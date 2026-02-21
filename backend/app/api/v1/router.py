"""API v1 router aggregator."""

from fastapi import APIRouter

from app.api.v1.endpoints import datasets, metrics, anomalies, forecast, ingest, dashboard

api_router = APIRouter()

api_router.include_router(datasets.router, prefix="/datasets", tags=["Datasets"])
api_router.include_router(metrics.router, prefix="/metrics", tags=["Metrics"])
api_router.include_router(anomalies.router, prefix="/anomalies", tags=["Anomalies"])
api_router.include_router(forecast.router, prefix="/forecast", tags=["Forecast"])
api_router.include_router(ingest.router, prefix="/ingest", tags=["Ingest"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
