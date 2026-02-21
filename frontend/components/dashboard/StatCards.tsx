"use client";

import { Database, TrendingUp, AlertTriangle, AlertCircle } from "lucide-react";
import { formatNumber } from "@/lib/utils";
import type { DashboardStats } from "@/types";

interface Props {
  stats: DashboardStats;
}

export function StatCards({ stats }: Props) {
  const cards = [
    {
      label: "Total Datasets",
      value: stats.total_datasets,
      icon: Database,
      color: "text-brand-400",
      bg: "bg-brand-400/10",
    },
    {
      label: "Data Points",
      value: formatNumber(stats.total_metrics, 0),
      icon: TrendingUp,
      color: "text-green-400",
      bg: "bg-green-400/10",
    },
    {
      label: "Total Anomalies",
      value: stats.total_anomalies,
      icon: AlertTriangle,
      color: "text-yellow-400",
      bg: "bg-yellow-400/10",
    },
    {
      label: "Active Alerts",
      value: stats.active_anomalies,
      icon: AlertCircle,
      color: "text-red-400",
      bg: "bg-red-400/10",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map(({ label, value, icon: Icon, color, bg }) => (
        <div key={label} className="stat-card">
          <div className={`w-10 h-10 rounded-lg ${bg} flex items-center justify-center mb-2`}>
            <Icon className={`w-5 h-5 ${color}`} />
          </div>
          <p className="stat-value">{typeof value === "number" ? value.toLocaleString() : value}</p>
          <p className="stat-label">{label}</p>
        </div>
      ))}
    </div>
  );
}
