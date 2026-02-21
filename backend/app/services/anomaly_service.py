"""Anomaly detection service with multiple algorithms."""

import json
from datetime import datetime
from typing import List, Optional, Tuple

import numpy as np
import structlog
from scipy import stats
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

from app.core.config import settings

logger = structlog.get_logger(__name__)


class AnomalyDetectionService:
    """
    Multi-method anomaly detection service supporting:
    - Z-Score (statistical baseline)
    - IQR (Interquartile Range - robust to outliers)
    - Isolation Forest (ML-based, good for multivariate)
    """

    def __init__(self):
        self.zscore_threshold = settings.ANOMALY_ZSCORE_THRESHOLD
        self.iqr_multiplier = settings.ANOMALY_IQR_MULTIPLIER

    def detect_zscore(
        self, values: np.ndarray, timestamps: List[datetime]
    ) -> List[dict]:
        """Z-Score based anomaly detection."""
        if len(values) < 10:
            logger.warning("insufficient_data_for_zscore", count=len(values))
            return []

        mean = np.mean(values)
        std = np.std(values)

        if std == 0:
            return []

        z_scores = np.abs((values - mean) / std)
        anomaly_indices = np.where(z_scores > self.zscore_threshold)[0]

        anomalies = []
        for idx in anomaly_indices:
            severity = self._calculate_severity(z_scores[idx], self.zscore_threshold)
            anomalies.append({
                "index": int(idx),
                "timestamp": timestamps[idx],
                "value": float(values[idx]),
                "expected_value": float(mean),
                "deviation_score": float(z_scores[idx]),
                "anomaly_type": "zscore",
                "severity": severity,
                "description": (
                    f"Value {values[idx]:.4f} deviates {z_scores[idx]:.2f} "
                    f"standard deviations from mean {mean:.4f}"
                ),
            })

        logger.info("zscore_detection_complete", total=len(values), anomalies=len(anomalies))
        return anomalies

    def detect_iqr(
        self, values: np.ndarray, timestamps: List[datetime]
    ) -> List[dict]:
        """IQR-based anomaly detection - robust to existing outliers."""
        if len(values) < 10:
            return []

        q1 = np.percentile(values, 25)
        q3 = np.percentile(values, 75)
        iqr = q3 - q1

        if iqr == 0:
            return []

        lower_bound = q1 - self.iqr_multiplier * iqr
        upper_bound = q3 + self.iqr_multiplier * iqr

        anomaly_indices = np.where((values < lower_bound) | (values > upper_bound))[0]
        median = np.median(values)

        anomalies = []
        for idx in anomaly_indices:
            deviation = abs(values[idx] - median) / (iqr + 1e-9)
            severity = self._calculate_severity(deviation, 3.0)
            direction = "high" if values[idx] > upper_bound else "low"
            anomalies.append({
                "index": int(idx),
                "timestamp": timestamps[idx],
                "value": float(values[idx]),
                "expected_value": float(median),
                "deviation_score": float(deviation),
                "anomaly_type": "iqr",
                "severity": severity,
                "description": (
                    f"Value {values[idx]:.4f} is unusually {direction}. "
                    f"Expected range: [{lower_bound:.4f}, {upper_bound:.4f}]"
                ),
            })

        logger.info("iqr_detection_complete", total=len(values), anomalies=len(anomalies))
        return anomalies

    def detect_isolation_forest(
        self, values: np.ndarray, timestamps: List[datetime], contamination: float = 0.05
    ) -> List[dict]:
        """Isolation Forest ML-based anomaly detection."""
        if len(values) < 50:
            logger.warning("insufficient_data_for_isolation_forest", count=len(values))
            return []

        X = values.reshape(-1, 1)
        scaler = StandardScaler()
        X_scaled = scaler.fit_transform(X)

        clf = IsolationForest(
            contamination=contamination,
            random_state=42,
            n_estimators=100,
        )
        predictions = clf.fit_predict(X_scaled)
        scores = clf.decision_function(X_scaled)  # Higher = more normal

        anomaly_indices = np.where(predictions == -1)[0]
        mean_val = np.mean(values)

        anomalies = []
        for idx in anomaly_indices:
            deviation_score = float(abs(scores[idx]))
            severity = self._calculate_severity(deviation_score, 0.1)
            anomalies.append({
                "index": int(idx),
                "timestamp": timestamps[idx],
                "value": float(values[idx]),
                "expected_value": float(mean_val),
                "deviation_score": deviation_score,
                "anomaly_type": "isolation_forest",
                "severity": severity,
                "description": (
                    f"Isolation Forest identified value {values[idx]:.4f} as anomalous "
                    f"(anomaly score: {deviation_score:.4f})"
                ),
            })

        logger.info("isolation_forest_complete", total=len(values), anomalies=len(anomalies))
        return anomalies

    def detect(
        self,
        values: np.ndarray,
        timestamps: List[datetime],
        method: str = "zscore",
    ) -> List[dict]:
        """Dispatch to the appropriate detection method."""
        method_map = {
            "zscore": self.detect_zscore,
            "iqr": self.detect_iqr,
            "isolation_forest": self.detect_isolation_forest,
        }
        if method not in method_map:
            raise ValueError(f"Unknown method: {method}. Choose from {list(method_map.keys())}")

        return method_map[method](values, timestamps)

    @staticmethod
    def _calculate_severity(score: float, threshold: float) -> str:
        ratio = score / threshold
        if ratio >= 5:
            return "critical"
        elif ratio >= 3:
            return "high"
        elif ratio >= 2:
            return "medium"
        return "low"


anomaly_service = AnomalyDetectionService()
