"""Data ingestion endpoints - supports sync and async bulk ingest."""

import json
import uuid

import structlog
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.dataset import Dataset
from app.schemas.schemas import IngestResponse, MetricBulkIngest
from app.services.metric_service import metric_service
from app.websockets.manager import ws_manager
from datetime import datetime
from sqlalchemy import select

logger = structlog.get_logger(__name__)
router = APIRouter()

# Threshold: below this, ingest synchronously; above, use Celery
ASYNC_THRESHOLD = 10000


@router.post("/", response_model=IngestResponse)
async def ingest_data(
    payload: MetricBulkIngest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """
    Ingest data points into a dataset.
    - < 10k points: synchronous (immediate response)
    - >= 10k points: dispatched to Celery worker (returns task_id)
    """
    # Verify dataset exists
    result = await db.execute(select(Dataset).where(Dataset.id == payload.dataset_id))
    dataset = result.scalar_one_or_none()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    point_count = len(payload.points)

    if point_count < ASYNC_THRESHOLD:
        # Synchronous ingest
        inserted = await metric_service.bulk_insert(db, payload.dataset_id, payload.points)

        # Notify WebSocket subscribers
        background_tasks.add_task(
            ws_manager.broadcast_to_dataset,
            str(payload.dataset_id),
            {
                "type": "data_ingested",
                "dataset_id": str(payload.dataset_id),
                "count": inserted,
                "timestamp": datetime.utcnow().isoformat(),
            },
        )

        return IngestResponse(
            ingested=inserted,
            dataset_id=payload.dataset_id,
            message=f"Synchronously ingested {inserted} data points",
        )
    else:
        # Async via Celery
        from app.tasks.celery_app import run_bulk_ingest

        points_json = json.dumps([p.model_dump(mode="json") for p in payload.points], default=str)
        task = run_bulk_ingest.delay(str(payload.dataset_id), points_json)

        logger.info("bulk_ingest_dispatched", dataset_id=str(payload.dataset_id), points=point_count, task_id=task.id)

        return IngestResponse(
            ingested=point_count,
            dataset_id=payload.dataset_id,
            task_id=task.id,
            message=f"Async ingest of {point_count} points queued (task: {task.id})",
        )


@router.get("/task/{task_id}")
async def get_task_status(task_id: str):
    """Check status of a background ingest task."""
    from app.tasks.celery_app import celery_app
    task = celery_app.AsyncResult(task_id)
    return {
        "task_id": task_id,
        "status": task.status,
        "result": task.result if task.ready() else None,
    }
