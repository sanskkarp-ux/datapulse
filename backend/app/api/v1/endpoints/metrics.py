"""Metrics query endpoints."""

import uuid
from datetime import datetime
from typing import List, Optional

import structlog
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.schemas import TimeSeriesResponse
from app.services.metric_service import metric_service

logger = structlog.get_logger(__name__)
router = APIRouter()


@router.get("/{dataset_id}/timeseries", response_model=TimeSeriesResponse)
async def get_time_series(
    dataset_id: uuid.UUID,
    metric_name: str = Query(..., description="Name of the metric"),
    start_time: Optional[datetime] = Query(None),
    end_time: Optional[datetime] = Query(None),
    limit: int = Query(1000, ge=1, le=10000),
    offset: int = Query(0, ge=0),
    downsample: Optional[int] = Query(None, ge=10, le=5000),
    db: AsyncSession = Depends(get_db),
):
    """Get time series data for a metric with optional downsampling."""
    points, total = await metric_service.get_time_series(
        db,
        dataset_id,
        metric_name,
        start_time=start_time,
        end_time=end_time,
        limit=limit,
        offset=offset,
        downsample=downsample,
    )

    return TimeSeriesResponse(
        dataset_id=dataset_id,
        metric_name=metric_name,
        points=points,
        total_count=total,
        downsampled=downsample is not None and len(points) < total,
    )


@router.get("/{dataset_id}/names")
async def get_metric_names(
    dataset_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
):
    """Get all metric names for a dataset."""
    names = await metric_service.get_metric_names(db, dataset_id)
    return {"dataset_id": str(dataset_id), "metric_names": names}


@router.get("/{dataset_id}/stats")
async def get_metric_stats(
    dataset_id: uuid.UUID,
    metric_name: str = Query(...),
    db: AsyncSession = Depends(get_db),
):
    """Get summary statistics for a metric."""
    stats = await metric_service.get_summary_stats(db, dataset_id, metric_name)
    return {"dataset_id": str(dataset_id), "metric_name": metric_name, **stats}
