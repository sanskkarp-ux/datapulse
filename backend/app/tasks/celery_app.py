"""Celery application and background task definitions."""

import asyncio
import json
import uuid
from datetime import datetime
from typing import Any

import structlog
from celery import Celery
from celery.schedules import crontab

from app.core.config import settings

logger = structlog.get_logger(__name__)

# Create Celery app
celery_app = Celery(
    "datapulse",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.tasks.celery_app"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    task_routes={
        "app.tasks.celery_app.run_anomaly_detection": {"queue": "analysis"},
        "app.tasks.celery_app.run_bulk_ingest": {"queue": "ingest"},
        "app.tasks.celery_app.generate_dataset_report": {"queue": "reports"},
    },
    beat_schedule={
        "periodic-anomaly-scan": {
            "task": "app.tasks.celery_app.periodic_anomaly_scan",
            "schedule": crontab(minute="*/5"),  # Every 5 minutes
        },
    },
)


def run_async(coro):
    """Run async function in Celery sync context."""
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(coro)
    finally:
        loop.close()


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def run_anomaly_detection(self, dataset_id: str, metric_name: str, method: str = "zscore"):
    """Background anomaly detection task."""
    logger.info("anomaly_detection_task_started", dataset_id=dataset_id, metric_name=metric_name)

    async def _run():
        from app.db.session import AsyncSessionLocal
        from app.services.anomaly_service import anomaly_service
        from app.services.metric_service import metric_service
        from app.models.anomaly import Anomaly
        from app.websockets.manager import ws_manager

        async with AsyncSessionLocal() as db:
            values, timestamps = await metric_service.get_values_array(
                db, uuid.UUID(dataset_id), metric_name
            )

            if len(values) == 0:
                return {"status": "no_data"}

            detected = anomaly_service.detect(values, timestamps, method=method)

            # Persist anomalies
            for a in detected:
                anomaly = Anomaly(
                    dataset_id=uuid.UUID(dataset_id),
                    metric_name=metric_name,
                    timestamp=a["timestamp"],
                    value=a["value"],
                    expected_value=a.get("expected_value"),
                    deviation_score=a["deviation_score"],
                    anomaly_type=a["anomaly_type"],
                    severity=a["severity"],
                    description=a.get("description"),
                )
                db.add(anomaly)

            await db.commit()

            # Broadcast via WebSocket
            if detected:
                await ws_manager.publish_to_redis(
                    f"datapulse:{dataset_id}",
                    {
                        "type": "anomalies_detected",
                        "dataset_id": dataset_id,
                        "metric_name": metric_name,
                        "count": len(detected),
                        "anomalies": [
                            {
                                "timestamp": str(a["timestamp"]),
                                "value": a["value"],
                                "severity": a["severity"],
                            }
                            for a in detected[:10]
                        ],
                        "timestamp": datetime.utcnow().isoformat(),
                    },
                )

            return {"status": "complete", "anomalies_detected": len(detected)}

    try:
        return run_async(_run())
    except Exception as exc:
        logger.error("anomaly_detection_task_failed", error=str(exc))
        raise self.retry(exc=exc)


@celery_app.task(bind=True, max_retries=2)
def run_bulk_ingest(self, dataset_id: str, points_json: str):
    """Process large bulk ingest in background."""
    logger.info("bulk_ingest_task_started", dataset_id=dataset_id)

    async def _run():
        from app.db.session import AsyncSessionLocal
        from app.services.metric_service import metric_service
        from app.schemas.schemas import MetricPoint
        from app.websockets.manager import ws_manager

        points_data = json.loads(points_json)
        points = [MetricPoint(**p) for p in points_data]

        async with AsyncSessionLocal() as db:
            inserted = await metric_service.bulk_insert(db, uuid.UUID(dataset_id), points)

        # Notify via WebSocket
        await ws_manager.publish_to_redis(
            f"datapulse:{dataset_id}",
            {
                "type": "data_ingested",
                "dataset_id": dataset_id,
                "count": inserted,
                "timestamp": datetime.utcnow().isoformat(),
            },
        )
        return {"status": "complete", "inserted": inserted}

    try:
        return run_async(_run())
    except Exception as exc:
        logger.error("bulk_ingest_task_failed", error=str(exc))
        raise self.retry(exc=exc)


@celery_app.task
def periodic_anomaly_scan():
    """Periodic scan of all active datasets for anomalies."""
    logger.info("periodic_anomaly_scan_started")

    async def _run():
        from app.db.session import AsyncSessionLocal
        from app.models.dataset import Dataset
        from sqlalchemy import select

        async with AsyncSessionLocal() as db:
            result = await db.execute(select(Dataset).limit(50))
            datasets = result.scalars().all()

        for dataset in datasets:
            run_anomaly_detection.delay(str(dataset.id), "default", "zscore")

        return {"scanned": len(datasets)}

    return run_async(_run())
