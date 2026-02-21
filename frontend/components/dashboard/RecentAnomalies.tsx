"use client";

import { AlertTriangle } from "lucide-react";
import { formatRelative, severityColor } from "@/lib/utils";
import type { Anomaly } from "@/types";
import { cn } from "@/lib/utils";

interface Props {
  anomalies: Anomaly[];
}

export function RecentAnomalies({ anomalies }: Props) {
  return (
    <div className="card h-full">
      <div className="card-header">
        <h3 className="font-semibold text-white">Recent Anomalies</h3>
        <span className="badge bg-slate-800 text-gray-400">{anomalies.length}</span>
      </div>
      <div className="divide-y divide-slate-800 max-h-[380px] overflow-y-auto">
        {anomalies.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-8">No anomalies detected</p>
        ) : (
          anomalies.map((a) => (
            <div key={a.id} className="px-4 py-3 flex items-start gap-3">
              <AlertTriangle
                className={cn("w-4 h-4 mt-0.5 shrink-0", severityColor(a.severity))}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-white font-medium truncate">{a.metric_name}</p>
                <p className="text-xs text-gray-400 truncate">{a.description || `Value: ${a.value.toFixed(2)}`}</p>
                <p className="text-xs text-gray-500">{formatRelative(a.detected_at)}</p>
              </div>
              <span className={cn("badge shrink-0", `badge-${a.severity}`)}>
                {a.severity}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
