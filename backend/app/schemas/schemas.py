"""Pydantic schemas for request/response validation."""

import uuid
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


# ─── Dataset Schemas ─────────────────────────────────────────────────────────

class DatasetBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    source: Optional[str] = None
    category: str = Field(default="general", max_length=100)


class DatasetCreate(DatasetBase):
    pass


class DatasetUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    source: Optional[str] = None
    category: Optional[str] = None


class DatasetResponse(DatasetBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_at: datetime
    updated_at: datetime


# ─── Metric Schemas ───────────────────────────────────────────────────────────

class MetricPoint(BaseModel):
    metric_name: str = Field(..., min_length=1, max_length=100)
    value: float
    timestamp: datetime
    tags: Optional[dict] = None


class MetricBulkIngest(BaseModel):
    dataset_id: uuid.UUID
    points: List[MetricPoint] = Field(..., min_length=1, max_length=100000)

    @field_validator("points")
    @classmethod
    def validate_points(cls, v):
        if len(v) > 100000:
            raise ValueError("Maximum 100,000 data points per batch")
        return v


class MetricResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    dataset_id: uuid.UUID
    metric_name: str
    value: float
    timestamp: datetime
    tags: Optional[str] = None
    created_at: datetime


class MetricQueryParams(BaseModel):
    dataset_id: uuid.UUID
    metric_name: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    limit: int = Field(default=1000, ge=1, le=10000)
    offset: int = Field(default=0, ge=0)
    downsample: Optional[int] = None  # downsample to N points


class TimeSeriesPoint(BaseModel):
    timestamp: datetime
    value: float
    metric_name: str


class TimeSeriesResponse(BaseModel):
    dataset_id: uuid.UUID
    metric_name: str
    points: List[TimeSeriesPoint]
    total_count: int
    downsampled: bool = False


# ─── Anomaly Schemas ──────────────────────────────────────────────────────────

class AnomalyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    dataset_id: uuid.UUID
    metric_name: str
    timestamp: datetime
    value: float
    expected_value: Optional[float]
    deviation_score: float
    anomaly_type: str
    severity: str
    description: Optional[str]
    detected_at: datetime
    is_acknowledged: bool


class AnomalyDetectRequest(BaseModel):
    dataset_id: uuid.UUID
    metric_name: str
    method: str = Field(default="zscore", pattern="^(zscore|iqr|isolation_forest)$")
    window_size: Optional[int] = Field(default=None, ge=10, le=10000)


# ─── Forecast Schemas ─────────────────────────────────────────────────────────

class ForecastRequest(BaseModel):
    dataset_id: uuid.UUID
    metric_name: str
    periods: int = Field(default=24, ge=1, le=168)
    model: str = Field(default="holt_winters", pattern="^(holt_winters|linear|arima)$")


class ForecastPoint(BaseModel):
    timestamp: datetime
    predicted_value: float
    lower_bound: float
    upper_bound: float
    confidence: float


class ForecastResponse(BaseModel):
    dataset_id: uuid.UUID
    metric_name: str
    model_used: str
    forecast: List[ForecastPoint]
    model_accuracy: Optional[float] = None
    generated_at: datetime


# ─── Dashboard Schemas ────────────────────────────────────────────────────────

class DashboardStats(BaseModel):
    total_datasets: int
    total_metrics: int
    total_anomalies: int
    active_anomalies: int
    datasets: List[DatasetResponse]
    recent_anomalies: List[AnomalyResponse]


class IngestResponse(BaseModel):
    ingested: int
    dataset_id: uuid.UUID
    task_id: Optional[str] = None
    message: str
