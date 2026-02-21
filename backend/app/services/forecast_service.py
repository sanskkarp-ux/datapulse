"""Forecasting service with multiple models."""

from datetime import datetime, timedelta, timezone
from typing import List, Optional, Tuple

import numpy as np
import structlog
from statsmodels.tsa.holtwinters import ExponentialSmoothing

from app.core.config import settings

logger = structlog.get_logger(__name__)


class ForecastingService:
    """
    Time series forecasting service supporting:
    - Holt-Winters (Exponential Smoothing) - default, handles trend+seasonality
    - Linear Regression - simple trend extrapolation
    - ARIMA-style (simplified via statsmodels)
    """

    def forecast_holt_winters(
        self,
        values: np.ndarray,
        timestamps: List[datetime],
        periods: int,
        confidence: float = 0.95,
    ) -> Tuple[List[dict], float]:
        """Holt-Winters exponential smoothing forecast."""
        if len(values) < 14:
            raise ValueError("Need at least 14 data points for Holt-Winters")

        # Determine frequency hint from timestamps
        seasonal_periods = self._detect_seasonal_periods(timestamps)

        try:
            model = ExponentialSmoothing(
                values,
                trend="add",
                seasonal="add" if seasonal_periods > 1 else None,
                seasonal_periods=seasonal_periods if seasonal_periods > 1 else None,
                damped_trend=True,
            )
            fit = model.fit(optimized=True, use_brute=False)
            forecast_values = fit.forecast(periods)

            # Confidence intervals via simulation
            residuals = fit.resid
            residual_std = np.std(residuals)
            z_score = 1.96 if confidence >= 0.95 else 1.645

            # Generate future timestamps
            if len(timestamps) >= 2:
                freq = (timestamps[-1] - timestamps[-2]).total_seconds()
            else:
                freq = 3600  # default 1 hour

            forecast_points = []
            for i, pred in enumerate(forecast_values):
                ts = timestamps[-1] + timedelta(seconds=freq * (i + 1))
                margin = z_score * residual_std * np.sqrt(i + 1)
                forecast_points.append({
                    "timestamp": ts,
                    "predicted_value": float(pred),
                    "lower_bound": float(pred - margin),
                    "upper_bound": float(pred + margin),
                    "confidence": confidence,
                })

            # Calculate accuracy on training data (MAPE)
            fitted = fit.fittedvalues
            mape = float(np.mean(np.abs((values - fitted) / (np.abs(values) + 1e-9))) * 100)
            accuracy = max(0.0, min(100.0, 100 - mape))

            logger.info("holt_winters_forecast_complete", periods=periods, accuracy=accuracy)
            return forecast_points, accuracy

        except Exception as e:
            logger.warning("holt_winters_failed", error=str(e), fallback="linear")
            return self.forecast_linear(values, timestamps, periods, confidence)

    def forecast_linear(
        self,
        values: np.ndarray,
        timestamps: List[datetime],
        periods: int,
        confidence: float = 0.95,
    ) -> Tuple[List[dict], float]:
        """Simple linear regression forecast."""
        n = len(values)
        x = np.arange(n)
        
        # Linear regression
        coeffs = np.polyfit(x, values, 1)
        slope, intercept = coeffs
        
        # Residuals for confidence intervals
        fitted = np.polyval(coeffs, x)
        residuals = values - fitted
        residual_std = np.std(residuals)
        z_score = 1.96

        if len(timestamps) >= 2:
            freq = (timestamps[-1] - timestamps[-2]).total_seconds()
        else:
            freq = 3600

        forecast_points = []
        for i in range(periods):
            x_future = n + i
            pred = slope * x_future + intercept
            ts = timestamps[-1] + timedelta(seconds=freq * (i + 1))
            margin = z_score * residual_std * np.sqrt(i + 1)
            forecast_points.append({
                "timestamp": ts,
                "predicted_value": float(pred),
                "lower_bound": float(pred - margin),
                "upper_bound": float(pred + margin),
                "confidence": confidence,
            })

        r2 = 1 - (np.sum((values - fitted) ** 2) / (np.sum((values - np.mean(values)) ** 2) + 1e-9))
        accuracy = float(max(0, min(100, r2 * 100)))

        logger.info("linear_forecast_complete", periods=periods, accuracy=accuracy)
        return forecast_points, accuracy

    def forecast_arima(
        self,
        values: np.ndarray,
        timestamps: List[datetime],
        periods: int,
        confidence: float = 0.95,
    ) -> Tuple[List[dict], float]:
        """Simplified ARIMA using statsmodels SARIMAX."""
        try:
            from statsmodels.tsa.statespace.sarimax import SARIMAX
            model = SARIMAX(values, order=(1, 1, 1), enforce_stationarity=False, enforce_invertibility=False)
            fit = model.fit(disp=False, maxiter=50)
            
            forecast_result = fit.get_forecast(steps=periods)
            pred_mean = forecast_result.predicted_mean
            conf_int = forecast_result.conf_int(alpha=1 - confidence)

            if len(timestamps) >= 2:
                freq = (timestamps[-1] - timestamps[-2]).total_seconds()
            else:
                freq = 3600

            forecast_points = []
            for i in range(periods):
                ts = timestamps[-1] + timedelta(seconds=freq * (i + 1))
                forecast_points.append({
                    "timestamp": ts,
                    "predicted_value": float(pred_mean.iloc[i]),
                    "lower_bound": float(conf_int.iloc[i, 0]),
                    "upper_bound": float(conf_int.iloc[i, 1]),
                    "confidence": confidence,
                })

            aic = fit.aic
            accuracy = max(0.0, min(100.0, 100 - abs(aic) / 100))
            logger.info("arima_forecast_complete", periods=periods)
            return forecast_points, accuracy

        except Exception as e:
            logger.warning("arima_failed", error=str(e), fallback="holt_winters")
            return self.forecast_holt_winters(values, timestamps, periods, confidence)

    def forecast(
        self,
        values: np.ndarray,
        timestamps: List[datetime],
        periods: int,
        model: str = "holt_winters",
    ) -> Tuple[List[dict], float, str]:
        """Dispatch to appropriate model."""
        model_map = {
            "holt_winters": self.forecast_holt_winters,
            "linear": self.forecast_linear,
            "arima": self.forecast_arima,
        }
        if model not in model_map:
            raise ValueError(f"Unknown model: {model}")

        try:
            points, accuracy = model_map[model](values, timestamps, periods)
            return points, accuracy, model
        except Exception as e:
            logger.error("forecast_failed", model=model, error=str(e))
            raise

    @staticmethod
    def _detect_seasonal_periods(timestamps: List[datetime]) -> int:
        """Heuristic to detect seasonality period."""
        if len(timestamps) < 2:
            return 1

        freq_seconds = (timestamps[-1] - timestamps[0]).total_seconds() / max(len(timestamps) - 1, 1)

        if freq_seconds <= 300:  # <= 5min data -> hourly seasonality = 12 points
            return 12
        elif freq_seconds <= 3600:  # <= 1hr data -> daily seasonality = 24 points
            return 24
        elif freq_seconds <= 86400:  # <= 1day -> weekly = 7
            return 7
        return 1


forecast_service = ForecastingService()
