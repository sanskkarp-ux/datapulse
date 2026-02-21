"use client";

import useSWR from "swr";
import { getMetricStats } from "@/lib/api";
import { formatNumber } from "@/lib/utils";
import { Skeleton } from "@/components/ui/Skeleton";

interface Props {
  datasetId: string;
  metricName: string;
}

export function MetricStatsCard({ datasetId, metricName }: Props) {
  const { data, isLoading } = useSWR(
    ["metric-stats", datasetId, metricName],
    () => getMetricStats(datasetId, metricName)
  );

  if (isLoading) return <Skeleton className="h-16" />;
  if (!data) return null;

  const stats = [
    { label: "Count", value: data.count?.toLocaleString() ?? "—" },
    { label: "Min", value: data.min != null ? formatNumber(data.min) : "—" },
    { label: "Max", value: data.max != null ? formatNumber(data.max) : "—" },
    { label: "Mean", value: data.mean != null ? formatNumber(data.mean) : "—" },
    { label: "Std Dev", value: data.stddev != null ? formatNumber(data.stddev) : "—" },
  ];

  return (
    <div className="card px-5 py-3">
      <div className="flex flex-wrap gap-6">
        {stats.map(({ label, value }) => (
          <div key={label}>
            <p className="text-xs text-gray-400">{label}</p>
            <p className="text-sm font-semibold text-white">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
