"""Anomaly detection endpoints."""

import uuid
from datetime import datetime
from typing import List, Optional

import numpy as np
import structlog
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.anomaly import Anomaly
from app.schemas.schemas import AnomalyDetectRequest, AnomalyResponse
from app.services.anomaly_service import anomaly_service
from app.services.metric_service import metric_service
from app.websockets.manager import ws_manager

logger = structlog.get_logger(__name__)
router = APIRouter()


@router.post("/detect", response_model=List[AnomalyResponse])
async def detect_anomalies(
    payload: AnomalyDetectRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Run anomaly detection on a dataset metric synchronously."""
    values, timestamps = await metric_service.get_values_array(
        db, payload.dataset_id, payload.metric_name, max_points=50000
    )

    if len(values) < 10:
        raise HTTPException(
            status_code=422,
            detail="Insufficient data points (minimum 10 required for anomaly detection)",
        )

    detected = anomaly_service.detect(values, timestamps, method=payload.method)

    # Persist detected anomalies
    saved_anomalies = []
    for a in detected:
        anomaly = Anomaly(
            dataset_id=payload.dataset_id,
            metric_name=payload.metric_name,
            timestamp=a["timestamp"],
            value=a["value"],
            expected_value=a.get("expected_value"),
            deviation_score=a["deviation_score"],
            anomaly_type=a["anomaly_type"],
            severity=a["severity"],
            description=a.get("description"),
        )
        db.add(anomaly)
        saved_anomalies.append(anomaly)

    await db.commit()
    for a in saved_anomalies:
        await db.refresh(a)

    # Broadcast
    if detected:
        background_tasks.add_task(
            ws_manager.broadcast_to_dataset,
            str(payload.dataset_id),
            {
                "type": "anomalies_detected",
                "dataset_id": str(payload.dataset_id),
                "metric_name": payload.metric_name,
                "count": len(detected),
                "timestamp": datetime.utcnow().isoformat(),
            },
        )

    logger.info("anomaly_detection_complete", dataset_id=str(payload.dataset_id), found=len(detected))
    return saved_anomalies


@router.post("/detect/async")
async def detect_anomalies_async(payload: AnomalyDetectRequest):
    """Trigger background anomaly detection via Celery."""
    from app.tasks.celery_app import run_anomaly_detection

    task = run_anomaly_detection.delay(
        str(payload.dataset_id), payload.metric_name, payload.method
    )
    return {"task_id": task.id, "status": "queued"}


@router.get("/", response_model=List[AnomalyResponse])
async def list_anomalies(
    dataset_id: uuid.UUID = Query(...),
    metric_name: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    acknowledged: Optional[bool] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
):
    """List anomalies for a dataset."""
    query = select(Anomaly).where(Anomaly.dataset_id == dataset_id)

    if metric_name:
        query = query.where(Anomaly.metric_name == metric_name)
    if severity:
        query = query.where(Anomaly.severity == severity)
    if acknowledged is not None:
        query = query.where(Anomaly.is_acknowledged == acknowledged)

    query = query.order_by(Anomaly.detected_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.patch("/{anomaly_id}/acknowledge", response_model=AnomalyResponse)
async def acknowledge_anomaly(anomaly_id: int, db: AsyncSession = Depends(get_db)):
    """Acknowledge an anomaly."""
    result = await db.execute(select(Anomaly).where(Anomaly.id == anomaly_id))
    anomaly = result.scalar_one_or_none()
    if not anomaly:
        raise HTTPException(status_code=404, detail="Anomaly not found")

    anomaly.is_acknowledged = True
    await db.commit()
    await db.refresh(anomaly)
    return anomaly
