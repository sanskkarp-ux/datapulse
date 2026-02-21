"""Metric data point SQLAlchemy model - optimized for 100k+ points."""

import uuid
from datetime import datetime

from sqlalchemy import DateTime, Float, Index, Integer, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Metric(Base):
    __tablename__ = "metrics"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    dataset_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    metric_name: Mapped[str] = mapped_column(String(100), nullable=False)
    value: Mapped[float] = mapped_column(Float, nullable=False)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    tags: Mapped[str | None] = mapped_column(String(500), nullable=True)  # JSON string for tags
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    dataset = relationship("Dataset", back_populates="metrics")

    __table_args__ = (
        Index("idx_metrics_dataset_timestamp", "dataset_id", "timestamp"),
        Index("idx_metrics_name_timestamp", "metric_name", "timestamp"),
        Index("idx_metrics_timestamp_brin", "timestamp", postgresql_using="brin"),
    )

    def __repr__(self) -> str:
        return f"<Metric id={self.id} name={self.metric_name} value={self.value}>"
