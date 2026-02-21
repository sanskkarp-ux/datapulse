// ─── Core Types ──────────────────────────────────────────────────────────────

export interface Dataset {
  id: string;
  name: string;
  description?: string;
  source?: string;
  category: string;
  created_at: string;
  updated_at: string;
}

export interface DatasetCreate {
  name: string;
  description?: string;
  source?: string;
  category?: string;
}

export interface MetricPoint {
  metric_name: string;
  value: number;
  timestamp: string;
  tags?: Record<string, string>;
}

export interface TimeSeriesPoint {
  timestamp: string;
  value: number;
  metric_name: string;
}

export interface TimeSeriesResponse {
  dataset_id: string;
  metric_name: string;
  points: TimeSeriesPoint[];
  total_count: number;
  downsampled: boolean;
}

export interface Anomaly {
  id: number;
  dataset_id: string;
  metric_name: string;
  timestamp: string;
  value: number;
  expected_value?: number;
  deviation_score: number;
  anomaly_type: string;
  severity: "low" | "medium" | "high" | "critical";
  description?: string;
  detected_at: string;
  is_acknowledged: boolean;
}

export interface ForecastPoint {
  timestamp: string;
  predicted_value: number;
  lower_bound: number;
  upper_bound: number;
  confidence: number;
}

export interface ForecastResponse {
  dataset_id: string;
  metric_name: string;
  model_used: string;
  forecast: ForecastPoint[];
  model_accuracy?: number;
  generated_at: string;
}

export interface DashboardStats {
  total_datasets: number;
  total_metrics: number;
  total_anomalies: number;
  active_anomalies: number;
  datasets: Dataset[];
  recent_anomalies: Anomaly[];
}

export interface IngestResponse {
  ingested: number;
  dataset_id: string;
  task_id?: string;
  message: string;
}

export interface MetricStats {
  count: number;
  min?: number;
  max?: number;
  mean?: number;
  stddev?: number;
  start?: string;
  end?: string;
}

// ─── WebSocket Messages ───────────────────────────────────────────────────────

export type WsMessageType =
  | "connected"
  | "heartbeat"
  | "pong"
  | "subscribed"
  | "data_ingested"
  | "anomalies_detected";

export interface WsMessage {
  type: WsMessageType;
  dataset_id?: string;
  timestamp?: string;
  count?: number;
  metric_name?: string;
  anomalies?: Array<{ timestamp: string; value: number; severity: string }>;
  connections?: number;
}

// ─── UI State ─────────────────────────────────────────────────────────────────

export type LoadingState = "idle" | "loading" | "success" | "error";

export interface ApiError {
  detail: string;
  status?: number;
}
