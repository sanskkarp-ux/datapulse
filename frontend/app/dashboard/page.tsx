"use client";

import { useEffect } from "react";
import useSWR from "swr";
import { getDashboardStats } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { StatCards } from "@/components/dashboard/StatCards";
import { RecentAnomalies } from "@/components/dashboard/RecentAnomalies";
import { DatasetList } from "@/components/dashboard/DatasetList";
import { LiveFeed } from "@/components/dashboard/LiveFeed";
import { useDatasetWebSocket } from "@/hooks/useWebSocket";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { Skeleton } from "@/components/ui/Skeleton";

export default function DashboardPage() {
  const { activeDataset, handleWsMessage, refreshTrigger } = useAppStore();

  const {
    data: stats,
    error,
    isLoading,
    mutate,
  } = useSWR("/dashboard/stats", getDashboardStats, {
    refreshInterval: 30000,
    revalidateOnFocus: true,
  });

  // Re-fetch when WS triggers refresh
  useEffect(() => {
    mutate();
  }, [refreshTrigger, mutate]);

  // Global WS connection for active dataset
  useDatasetWebSocket(activeDataset?.id ?? null, {
    onMessage: handleWsMessage,
  });

  if (error) {
    return (
      <ErrorBanner
        title="Failed to load dashboard"
        message={error.detail || "Please check your connection and try again."}
        onRetry={() => mutate()}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-white">
          <span className="text-gradient">DataPulse</span> Dashboard
        </h1>
        <p className="text-gray-400 text-sm mt-1">
          Real-time analytics · Anomaly detection · Predictive insights
        </p>
      </div>

      {/* Stat cards */}
      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <StatCards stats={stats!} />
      )}

      {/* Main grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left: Dataset list */}
        <div className="xl:col-span-1">
          {isLoading ? (
            <Skeleton className="h-96" />
          ) : (
            <DatasetList datasets={stats?.datasets ?? []} />
          )}
        </div>

        {/* Center: Live feed */}
        <div className="xl:col-span-1">
          <LiveFeed />
        </div>

        {/* Right: Recent anomalies */}
        <div className="xl:col-span-1">
          {isLoading ? (
            <Skeleton className="h-96" />
          ) : (
            <RecentAnomalies anomalies={stats?.recent_anomalies ?? []} />
          )}
        </div>
      </div>
    </div>
  );
}
