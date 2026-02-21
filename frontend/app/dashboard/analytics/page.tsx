"use client";

import { useState, useCallback, useEffect } from "react";
import useSWR from "swr";
import { getTimeSeries, getMetricNames, detectAnomalies, getForecast } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { TimeSeriesChart } from "@/components/charts/TimeSeriesChart";
import { AnomalyChart } from "@/components/charts/AnomalyChart";
import { ForecastChart } from "@/components/charts/ForecastChart";
import { MetricStatsCard } from "@/components/dashboard/MetricStatsCard";
import { DatasetSelector } from "@/components/dashboard/DatasetSelector";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { Skeleton } from "@/components/ui/Skeleton";
import { useDatasetWebSocket } from "@/hooks/useWebSocket";
import { cn } from "@/lib/utils";
import type { Anomaly, ForecastResponse } from "@/types";

type Tab = "timeseries" | "anomalies" | "forecast";

export default function AnalyticsPage() {
  const { activeDataset, activeMetric, setActiveMetric, handleWsMessage, refreshTrigger } = useAppStore();
  const [tab, setTab] = useState<Tab>("timeseries");
  const [downsample, setDownsample] = useState<number | undefined>(500);
  const [anomalies, setAnomalies] = useState<Anomaly[]>([]);
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [forecasting, setForecasting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // WebSocket for live updates
  useDatasetWebSocket(activeDataset?.id ?? null, {
    onMessage: handleWsMessage,
  });

  // Metric names
  const { data: metricNames } = useSWR(
    activeDataset ? ["metric-names", activeDataset.id] : null,
    () => getMetricNames(activeDataset!.id)
  );

  useEffect(() => {
    if (metricNames && metricNames.length > 0 && !activeMetric) {
      setActiveMetric(metricNames[0]);
    }
  }, [metricNames, activeMetric, setActiveMetric]);

  // Time series data
  const { data: tsData, error: tsError, isLoading: tsLoading, mutate: mutateTs } = useSWR(
    activeDataset && activeMetric
      ? ["timeseries", activeDataset.id, activeMetric, downsample]
      : null,
    () =>
      getTimeSeries({
        dataset_id: activeDataset!.id,
        metric_name: activeMetric!,
        limit: 5000,
        downsample,
      }),
    { refreshInterval: 15000 }
  );

  useEffect(() => {
    mutateTs();
  }, [refreshTrigger, mutateTs]);

  const handleDetectAnomalies = useCallback(async () => {
    if (!activeDataset || !activeMetric) return;
    setAnalyzing(true);
    setActionError(null);
    try {
      const result = await detectAnomalies({
        dataset_id: activeDataset.id,
        metric_name: activeMetric,
        method: "zscore",
      });
      setAnomalies(result);
      setTab("anomalies");
    } catch (e: any) {
      setActionError(e.detail || "Anomaly detection failed");
    } finally {
      setAnalyzing(false);
    }
  }, [activeDataset, activeMetric]);

  const handleGenerateForecast = useCallback(async () => {
    if (!activeDataset || !activeMetric) return;
    setForecasting(true);
    setActionError(null);
    try {
      const result = await getForecast({
        dataset_id: activeDataset.id,
        metric_name: activeMetric,
        periods: 24,
        model: "holt_winters",
      });
      setForecast(result);
      setTab("forecast");
    } catch (e: any) {
      setActionError(e.detail || "Forecast generation failed");
    } finally {
      setForecasting(false);
    }
  }, [activeDataset, activeMetric]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "timeseries", label: "Time Series" },
    { id: "anomalies", label: `Anomalies${anomalies.length ? ` (${anomalies.length})` : ""}` },
    { id: "forecast", label: "Forecast" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Analytics</h1>
          <p className="text-gray-400 text-sm mt-1">
            Explore metrics, detect anomalies, and generate forecasts
          </p>
        </div>
        <DatasetSelector />
      </div>

      {!activeDataset ? (
        <div className="card p-12 text-center">
          <p className="text-gray-400">Select a dataset to begin analysis</p>
        </div>
      ) : (
        <>
          {/* Metric selector + actions */}
          <div className="flex flex-wrap items-center gap-3">
            <select
              className="input w-48"
              value={activeMetric ?? ""}
              onChange={(e) => setActiveMetric(e.target.value)}
            >
              {metricNames?.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <button
              className="btn-ghost"
              onClick={() => setDownsample(downsample ? undefined : 500)}
            >
              {downsample ? "Show All Points" : "Downsample"}
            </button>

            <button
              className="btn-primary"
              disabled={analyzing || !activeMetric}
              onClick={handleDetectAnomalies}
            >
              {analyzing ? "Detecting..." : "Detect Anomalies"}
            </button>

            <button
              className="btn-ghost"
              disabled={forecasting || !activeMetric}
              onClick={handleGenerateForecast}
            >
              {forecasting ? "Forecasting..." : "Generate Forecast"}
            </button>
          </div>

          {actionError && (
            <ErrorBanner
              title="Action Failed"
              message={actionError}
              onRetry={() => setActionError(null)}
            />
          )}

          {/* Stats */}
          {activeMetric && (
            <MetricStatsCard datasetId={activeDataset.id} metricName={activeMetric} />
          )}

          {/* Tabs */}
          <div className="card">
            <div className="card-header border-b border-slate-800">
              <div className="flex gap-1">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={cn(
                      "px-4 py-2 text-sm font-medium rounded-lg transition-colors",
                      tab === t.id
                        ? "bg-brand-600 text-white"
                        : "text-gray-400 hover:text-white hover:bg-slate-800"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-5">
              {tab === "timeseries" && (
                <>
                  {tsLoading && <Skeleton className="h-80" />}
                  {tsError && (
                    <ErrorBanner
                      title="Failed to load time series"
                      message={tsError.detail}
                      onRetry={() => mutateTs()}
                    />
                  )}
                  {tsData && (
                    <TimeSeriesChart
                      data={tsData.points}
                      metricName={activeMetric ?? ""}
                      downsampled={tsData.downsampled}
                      totalCount={tsData.total_count}
                    />
                  )}
                </>
              )}

              {tab === "anomalies" && (
                <AnomalyChart
                  timeSeries={tsData?.points ?? []}
                  anomalies={anomalies}
                  metricName={activeMetric ?? ""}
                />
              )}

              {tab === "forecast" && (
                <ForecastChart
                  historical={tsData?.points ?? []}
                  forecast={forecast}
                  metricName={activeMetric ?? ""}
                />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
