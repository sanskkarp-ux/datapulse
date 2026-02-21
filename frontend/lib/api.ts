/**
 * DataPulse API client - centralized axios instance with error handling.
 */

import axios, { AxiosError } from "axios";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const apiClient = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000,
});

// Request interceptor
apiClient.interceptors.request.use(
  (config) => {
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const message =
      (error.response?.data as { detail?: string })?.detail ||
      error.message ||
      "An unexpected error occurred";

    return Promise.reject({
      detail: message,
      status: error.response?.status,
    });
  }
);

// ─── API Functions ────────────────────────────────────────────────────────────

import type {
  Dataset,
  DatasetCreate,
  DashboardStats,
  TimeSeriesResponse,
  Anomaly,
  ForecastResponse,
  IngestResponse,
  MetricPoint,
  MetricStats,
} from "@/types";

// Dashboard
export const getDashboardStats = async (): Promise<DashboardStats> => {
  const { data } = await apiClient.get("/dashboard/stats");
  return data;
};

// Datasets
export const getDatasets = async (params?: {
  skip?: number;
  limit?: number;
  category?: string;
}): Promise<Dataset[]> => {
  const { data } = await apiClient.get("/datasets", { params });
  return data;
};

export const createDataset = async (payload: DatasetCreate): Promise<Dataset> => {
  const { data } = await apiClient.post("/datasets", payload);
  return data;
};

export const deleteDataset = async (id: string): Promise<void> => {
  await apiClient.delete(`/datasets/${id}`);
};

// Metrics
export const getTimeSeries = async (params: {
  dataset_id: string;
  metric_name: string;
  start_time?: string;
  end_time?: string;
  limit?: number;
  downsample?: number;
}): Promise<TimeSeriesResponse> => {
  const { data } = await apiClient.get(`/metrics/${params.dataset_id}/timeseries`, {
    params: {
      metric_name: params.metric_name,
      start_time: params.start_time,
      end_time: params.end_time,
      limit: params.limit || 1000,
      downsample: params.downsample,
    },
  });
  return data;
};

export const getMetricNames = async (datasetId: string): Promise<string[]> => {
  const { data } = await apiClient.get(`/metrics/${datasetId}/names`);
  return data.metric_names;
};

export const getMetricStats = async (
  datasetId: string,
  metricName: string
): Promise<MetricStats & { dataset_id: string; metric_name: string }> => {
  const { data } = await apiClient.get(`/metrics/${datasetId}/stats`, {
    params: { metric_name: metricName },
  });
  return data;
};

// Ingest
export const ingestData = async (
  datasetId: string,
  points: MetricPoint[]
): Promise<IngestResponse> => {
  const { data } = await apiClient.post("/ingest", {
    dataset_id: datasetId,
    points,
  });
  return data;
};

// Anomalies
export const detectAnomalies = async (params: {
  dataset_id: string;
  metric_name: string;
  method?: string;
}): Promise<Anomaly[]> => {
  const { data } = await apiClient.post("/anomalies/detect", params);
  return data;
};

export const getAnomalies = async (params: {
  dataset_id: string;
  metric_name?: string;
  severity?: string;
  acknowledged?: boolean;
  limit?: number;
}): Promise<Anomaly[]> => {
  const { data } = await apiClient.get("/anomalies", { params });
  return data;
};

export const acknowledgeAnomaly = async (id: number): Promise<Anomaly> => {
  const { data } = await apiClient.patch(`/anomalies/${id}/acknowledge`);
  return data;
};

// Forecast
export const getForecast = async (params: {
  dataset_id: string;
  metric_name: string;
  periods?: number;
  model?: string;
}): Promise<ForecastResponse> => {
  const { data } = await apiClient.post("/forecast", params);
  return data;
};
