"use client";

import {
  ComposedChart,
  Line,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { format } from "date-fns";
import type { TimeSeriesPoint, Anomaly } from "@/types";
import { formatNumber, severityColor } from "@/lib/utils";

interface Props {
  timeSeries: TimeSeriesPoint[];
  anomalies: Anomaly[];
  metricName: string;
}

const AnomalyDot = (props: any) => {
  const { cx, cy, payload } = props;
  const colors: Record<string, string> = {
    low: "#60a5fa",
    medium: "#facc15",
    high: "#fb923c",
    critical: "#f87171",
  };
  const color = colors[payload?.severity] || "#f87171";
  return (
    <g>
      <circle cx={cx} cy={cy} r={6} fill={color} stroke="#0f172a" strokeWidth={2} />
      <circle cx={cx} cy={cy} r={10} fill={color} fillOpacity={0.2} />
    </g>
  );
};

export function AnomalyChart({ timeSeries, anomalies, metricName }: Props) {
  // Build combined data
  const timeMap = new Map(
    timeSeries.map((p) => [
      format(new Date(p.timestamp), "MM/dd HH:mm"),
      p.value,
    ])
  );

  const anomalyTimestamps = new Set(
    anomalies.map((a) => format(new Date(a.timestamp), "MM/dd HH:mm"))
  );

  const chartData = timeSeries.map((p) => {
    const timeKey = format(new Date(p.timestamp), "MM/dd HH:mm");
    const matchingAnomaly = anomalies.find(
      (a) => format(new Date(a.timestamp), "MM/dd HH:mm") === timeKey
    );
    return {
      time: timeKey,
      value: p.value,
      anomaly: matchingAnomaly ? p.value : undefined,
      severity: matchingAnomaly?.severity,
    };
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-medium text-gray-300">{metricName} — Anomaly Detection</h4>
        <span className="badge badge-high">
          {anomalies.length} anomalies detected
        </span>
      </div>

      {anomalies.length === 0 ? (
        <div className="h-72 flex items-center justify-center text-gray-400">
          <p>No anomalies detected. Run detection to find anomalies.</p>
        </div>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#64748b" }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={(v) => formatNumber(v, 1)} width={60} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  return (
                    <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs">
                      <p className="text-gray-400">{payload[0]?.payload?.time}</p>
                      <p className="text-brand-400">Value: {formatNumber(payload[0]?.value as number)}</p>
                      {payload[0]?.payload?.severity && (
                        <p className="text-red-400">⚠ Anomaly: {payload[0]?.payload?.severity}</p>
                      )}
                    </div>
                  );
                }}
              />
              <Line type="monotone" dataKey="value" stroke="#0ea5e9" strokeWidth={1.5} dot={false} />
              <Scatter dataKey="anomaly" shape={<AnomalyDot />} />
            </ComposedChart>
          </ResponsiveContainer>

          {/* Anomaly list */}
          <div className="mt-4 max-h-48 overflow-y-auto space-y-1">
            {anomalies.slice(0, 20).map((a) => (
              <div key={a.id} className={`flex items-center gap-3 px-3 py-2 rounded-lg border badge-${a.severity}`}>
                <span className="text-xs font-medium capitalize">{a.severity}</span>
                <span className="text-xs text-gray-300 flex-1 truncate">{a.description}</span>
                <span className="text-xs text-gray-400">{format(new Date(a.timestamp), "MM/dd HH:mm")}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
