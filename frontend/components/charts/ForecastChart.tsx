"use client";

import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Legend,
} from "recharts";
import { format } from "date-fns";
import type { TimeSeriesPoint, ForecastResponse } from "@/types";
import { formatNumber } from "@/lib/utils";

interface Props {
  historical: TimeSeriesPoint[];
  forecast: ForecastResponse | null;
  metricName: string;
}

export function ForecastChart({ historical, forecast, metricName }: Props) {
  if (!forecast) {
    return (
      <div className="h-72 flex items-center justify-center text-gray-400">
        <p>Click &quot;Generate Forecast&quot; to predict future values</p>
      </div>
    );
  }

  // Take last 100 historical for context
  const recentHistory = historical.slice(-100).map((p) => ({
    time: format(new Date(p.timestamp), "MM/dd HH:mm"),
    historical: p.value,
    predicted: undefined as number | undefined,
    lower: undefined as number | undefined,
    upper: undefined as number | undefined,
  }));

  const forecastData = forecast.forecast.map((p) => ({
    time: format(new Date(p.timestamp), "MM/dd HH:mm"),
    historical: undefined as number | undefined,
    predicted: p.predicted_value,
    lower: p.lower_bound,
    upper: p.upper_bound,
  }));

  const combined = [...recentHistory, ...forecastData];
  const splitTime = recentHistory[recentHistory.length - 1]?.time;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-medium text-gray-300">{metricName} — Forecast</h4>
        <div className="flex items-center gap-4 text-xs text-gray-400">
          <span>Model: <span className="text-brand-400">{forecast.model_used}</span></span>
          {forecast.model_accuracy != null && (
            <span>Accuracy: <span className="text-green-400">{forecast.model_accuracy.toFixed(1)}%</span></span>
          )}
          <span>Horizon: <span className="text-white">{forecast.forecast.length}h</span></span>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={320}>
        <ComposedChart data={combined} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#64748b" }} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={(v) => formatNumber(v, 1)} width={60} />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              return (
                <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs">
                  <p className="text-gray-400 mb-1">{label}</p>
                  {payload.map((p: any) => (
                    <p key={p.name} style={{ color: p.color }}>
                      {p.name}: {p.value != null ? formatNumber(p.value) : "—"}
                    </p>
                  ))}
                </div>
              );
            }}
          />
          <Legend
            wrapperStyle={{ fontSize: "12px", color: "#94a3b8" }}
          />
          {splitTime && (
            <ReferenceLine x={splitTime} stroke="#475569" strokeDasharray="4 4" label={{ value: "Now", fill: "#64748b", fontSize: 11 }} />
          )}

          {/* Confidence interval */}
          <Area
            dataKey="upper"
            name="Upper Bound"
            stroke="none"
            fill="#0ea5e9"
            fillOpacity={0.1}
            legendType="none"
          />
          <Area
            dataKey="lower"
            name="Lower Bound"
            stroke="none"
            fill="#0f172a"
            fillOpacity={1}
            legendType="none"
          />

          <Line
            type="monotone"
            dataKey="historical"
            name="Historical"
            stroke="#0ea5e9"
            strokeWidth={1.5}
            dot={false}
            connectNulls={false}
          />
          <Line
            type="monotone"
            dataKey="predicted"
            name="Forecast"
            stroke="#34d399"
            strokeWidth={2}
            strokeDasharray="5 3"
            dot={false}
            connectNulls={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
