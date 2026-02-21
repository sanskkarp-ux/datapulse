"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Brush,
} from "recharts";
import { format } from "date-fns";
import type { TimeSeriesPoint } from "@/types";
import { formatNumber } from "@/lib/utils";

interface Props {
  data: TimeSeriesPoint[];
  metricName: string;
  downsampled?: boolean;
  totalCount?: number;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-xl">
      <p className="text-gray-400 mb-1">{label}</p>
      <p className="text-brand-400 font-semibold">{formatNumber(payload[0]?.value)}</p>
    </div>
  );
};

export function TimeSeriesChart({ data, metricName, downsampled, totalCount }: Props) {
  const chartData = data.map((p) => ({
    time: format(new Date(p.timestamp), "MM/dd HH:mm"),
    value: p.value,
    raw_ts: p.timestamp,
  }));

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-medium text-gray-300">{metricName}</h4>
        {downsampled && (
          <span className="text-xs text-gray-500">
            Showing {data.length.toLocaleString()} of {totalCount?.toLocaleString()} points (downsampled)
          </span>
        )}
      </div>
      <ResponsiveContainer width="100%" height={340}>
        <LineChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis
            dataKey="time"
            tick={{ fontSize: 11, fill: "#64748b" }}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickFormatter={(v) => formatNumber(v, 1)}
            width={60}
          />
          <Tooltip content={<CustomTooltip />} />
          <Brush dataKey="time" height={20} stroke="#1e293b" fill="#0f172a" travellerWidth={6} />
          <Line
            type="monotone"
            dataKey="value"
            stroke="#0ea5e9"
            strokeWidth={1.5}
            dot={data.length < 200}
            isAnimationActive={data.length < 500}
            activeDot={{ r: 4, fill: "#0ea5e9" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
