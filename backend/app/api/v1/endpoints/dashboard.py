"""Dashboard summary endpoint."""

import structlog
from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.anomaly import Anomaly
from app.models.dataset import Dataset
from app.models.metric import Metric
from app.schemas.schemas import DashboardStats

logger = structlog.get_logger(__name__)
router = APIRouter()


@router.get("/stats", response_model=DashboardStats)
async def get_dashboard_stats(db: AsyncSession = Depends(get_db)):
    """Get aggregated dashboard statistics."""

    # Counts
    dataset_count = (await db.execute(select(func.count(Dataset.id)))).scalar_one()
    metric_count = (await db.execute(select(func.count(Metric.id)))).scalar_one()
    anomaly_count = (await db.execute(select(func.count(Anomaly.id)))).scalar_one()
    active_anomalies = (
        await db.execute(
            select(func.count(Anomaly.id)).where(Anomaly.is_acknowledged == False)
        )
    ).scalar_one()

    # Recent datasets
    datasets_result = await db.execute(
        select(Dataset).order_by(Dataset.created_at.desc()).limit(10)
    )
    datasets = datasets_result.scalars().all()

    # Recent anomalies
    anomalies_result = await db.execute(
        select(Anomaly).order_by(Anomaly.detected_at.desc()).limit(10)
    )
    recent_anomalies = anomalies_result.scalars().all()

    return DashboardStats(
        total_datasets=dataset_count,
        total_metrics=metric_count,
        total_anomalies=anomaly_count,
        active_anomalies=active_anomalies,
        datasets=datasets,
        recent_anomalies=recent_anomalies,
    )
