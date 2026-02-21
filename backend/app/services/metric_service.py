"""Metrics CRUD and query service."""

import json
import uuid
from datetime import datetime
from typing import List, Optional

import numpy as np
import structlog
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.metric import Metric
from app.models.anomaly import Anomaly
from app.schemas.schemas import MetricPoint, TimeSeriesPoint

logger = structlog.get_logger(__name__)


class MetricService:

    @staticmethod
    async def bulk_insert(
        db: AsyncSession,
        dataset_id: uuid.UUID,
        points: List[MetricPoint],
    ) -> int:
        """High-performance bulk insert using core INSERT."""
        if not points:
            return 0

        # Build batch data
        rows = [
            {
                "dataset_id": str(dataset_id),
                "metric_name": p.metric_name,
                "value": p.value,
                "timestamp": p.timestamp,
                "tags": json.dumps(p.tags) if p.tags else None,
            }
            for p in points
        ]

        # Chunk into batches of 5000 for efficiency
        batch_size = 5000
        total_inserted = 0

        for i in range(0, len(rows), batch_size):
            batch = rows[i : i + batch_size]
            await db.execute(
                text(
                    """
                    INSERT INTO metrics (dataset_id, metric_name, value, timestamp, tags)
                    SELECT unnest(:dataset_ids::uuid[]),
                           unnest(:metric_names::text[]),
                           unnest(:values::float8[]),
                           unnest(:timestamps::timestamptz[]),
                           unnest(:tags_arr::text[])
                    """
                ),
                {
                    "dataset_ids": [r["dataset_id"] for r in batch],
                    "metric_names": [r["metric_name"] for r in batch],
                    "values": [r["value"] for r in batch],
                    "timestamps": [r["timestamp"] for r in batch],
                    "tags_arr": [r["tags"] for r in batch],
                },
            )
            total_inserted += len(batch)

        await db.commit()
        logger.info("bulk_insert_complete", dataset_id=str(dataset_id), count=total_inserted)
        return total_inserted

    @staticmethod
    async def get_time_series(
        db: AsyncSession,
        dataset_id: uuid.UUID,
        metric_name: str,
        start_time: Optional[datetime] = None,
        end_time: Optional[datetime] = None,
        limit: int = 1000,
        offset: int = 0,
        downsample: Optional[int] = None,
    ) -> tuple[List[TimeSeriesPoint], int]:
        """Fetch time series with optional downsampling (LTTB-like)."""
        query = select(Metric).where(
            Metric.dataset_id == dataset_id,
            Metric.metric_name == metric_name,
        )

        if start_time:
            query = query.where(Metric.timestamp >= start_time)
        if end_time:
            query = query.where(Metric.timestamp <= end_time)

        # Count
        count_query = select(func.count()).select_from(query.subquery())
        total = (await db.execute(count_query)).scalar_one()

        query = query.order_by(Metric.timestamp.asc()).limit(limit).offset(offset)
        result = await db.execute(query)
        metrics = result.scalars().all()

        points = [
            TimeSeriesPoint(
                timestamp=m.timestamp,
                value=m.value,
                metric_name=m.metric_name,
            )
            for m in metrics
        ]

        # Simple downsampling (every nth point)
        if downsample and len(points) > downsample:
            step = len(points) // downsample
            points = points[::step]

        return points, total

    @staticmethod
    async def get_metric_names(db: AsyncSession, dataset_id: uuid.UUID) -> List[str]:
        """Get distinct metric names for a dataset."""
        result = await db.execute(
            select(Metric.metric_name)
            .where(Metric.dataset_id == dataset_id)
            .distinct()
        )
        return [row[0] for row in result.fetchall()]

    @staticmethod
    async def get_values_array(
        db: AsyncSession,
        dataset_id: uuid.UUID,
        metric_name: str,
        start_time: Optional[datetime] = None,
        end_time: Optional[datetime] = None,
        max_points: int = 10000,
    ) -> tuple[np.ndarray, List[datetime]]:
        """Return numpy array + timestamps for analysis."""
        query = (
            select(Metric.value, Metric.timestamp)
            .where(
                Metric.dataset_id == dataset_id,
                Metric.metric_name == metric_name,
            )
            .order_by(Metric.timestamp.asc())
            .limit(max_points)
        )

        if start_time:
            query = query.where(Metric.timestamp >= start_time)
        if end_time:
            query = query.where(Metric.timestamp <= end_time)

        result = await db.execute(query)
        rows = result.fetchall()

        if not rows:
            return np.array([]), []

        values = np.array([r[0] for r in rows], dtype=np.float64)
        timestamps = [r[1] for r in rows]
        return values, timestamps

    @staticmethod
    async def get_summary_stats(
        db: AsyncSession,
        dataset_id: uuid.UUID,
        metric_name: str,
    ) -> dict:
        """Get aggregated stats for a metric."""
        result = await db.execute(
            select(
                func.count(Metric.id).label("count"),
                func.min(Metric.value).label("min"),
                func.max(Metric.value).label("max"),
                func.avg(Metric.value).label("mean"),
                func.stddev(Metric.value).label("stddev"),
                func.min(Metric.timestamp).label("start"),
                func.max(Metric.timestamp).label("end"),
            ).where(
                Metric.dataset_id == dataset_id,
                Metric.metric_name == metric_name,
            )
        )
        row = result.one()
        return {
            "count": row.count,
            "min": float(row.min) if row.min is not None else None,
            "max": float(row.max) if row.max is not None else None,
            "mean": float(row.mean) if row.mean is not None else None,
            "stddev": float(row.stddev) if row.stddev is not None else None,
            "start": row.start,
            "end": row.end,
        }


metric_service = MetricService()
