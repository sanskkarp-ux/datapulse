"""Predictive forecasting endpoints."""

from datetime import datetime

import structlog
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.schemas import ForecastRequest, ForecastPoint, ForecastResponse
from app.services.forecast_service import forecast_service
from app.services.metric_service import metric_service

logger = structlog.get_logger(__name__)
router = APIRouter()


@router.post("/", response_model=ForecastResponse)
async def generate_forecast(
    payload: ForecastRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Generate a time series forecast for a dataset metric.
    
    Supported models:
    - holt_winters: Exponential smoothing (handles trend + seasonality)
    - linear: Simple linear regression extrapolation
    - arima: ARIMA(1,1,1) statistical model
    """
    values, timestamps = await metric_service.get_values_array(
        db,
        payload.dataset_id,
        payload.metric_name,
        max_points=10000,
    )

    if len(values) < 10:
        raise HTTPException(
            status_code=422,
            detail="Insufficient data for forecasting (minimum 10 points required)",
        )

    try:
        forecast_points, accuracy, model_used = forecast_service.forecast(
            values,
            timestamps,
            periods=payload.periods,
            model=payload.model,
        )
    except Exception as e:
        logger.error("forecast_failed", error=str(e), model=payload.model)
        raise HTTPException(status_code=500, detail=f"Forecasting failed: {str(e)}")

    return ForecastResponse(
        dataset_id=payload.dataset_id,
        metric_name=payload.metric_name,
        model_used=model_used,
        forecast=[ForecastPoint(**p) for p in forecast_points],
        model_accuracy=accuracy,
        generated_at=datetime.utcnow(),
    )
