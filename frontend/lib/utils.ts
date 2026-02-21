import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNow } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTimestamp(ts: string, fmt = "MMM d, HH:mm:ss"): string {
  return format(new Date(ts), fmt);
}

export function formatRelative(ts: string): string {
  return formatDistanceToNow(new Date(ts), { addSuffix: true });
}

export function formatNumber(n: number, decimals = 2): string {
  if (n === null || n === undefined) return "—";
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toFixed(decimals);
}

export function severityColor(severity: string): string {
  const map: Record<string, string> = {
    low: "text-blue-400",
    medium: "text-yellow-400",
    high: "text-orange-400",
    critical: "text-red-400",
  };
  return map[severity] || "text-gray-400";
}

export function severityBg(severity: string): string {
  const map: Record<string, string> = {
    low: "bg-blue-400/10 border-blue-400/30",
    medium: "bg-yellow-400/10 border-yellow-400/30",
    high: "bg-orange-400/10 border-orange-400/30",
    critical: "bg-red-400/10 border-red-400/30",
  };
  return map[severity] || "bg-gray-400/10 border-gray-400/30";
}

export function generateMockTimeSeries(
  metricName: string,
  points = 100,
  baseValue = 50,
  variance = 15
): Array<{ metric_name: string; value: number; timestamp: string }> {
  const now = Date.now();
  return Array.from({ length: points }, (_, i) => ({
    metric_name: metricName,
    value: baseValue + (Math.random() - 0.5) * variance * 2 + Math.sin(i / 10) * 10,
    timestamp: new Date(now - (points - i) * 60000).toISOString(),
  }));
}
