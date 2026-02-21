"use client";

import { useState } from "react";
import { useAppStore } from "@/lib/store";
import { useDatasetWebSocket } from "@/hooks/useWebSocket";
import { Activity, Wifi } from "lucide-react";
import { format } from "date-fns";
import type { WsMessage } from "@/types";

interface FeedItem {
  id: string;
  type: string;
  message: string;
  timestamp: Date;
}

export function LiveFeed() {
  const { activeDataset, handleWsMessage } = useAppStore();
  const [feed, setFeed] = useState<FeedItem[]>([]);

  const { isConnected } = useDatasetWebSocket(activeDataset?.id ?? null, {
    onMessage: (msg: WsMessage) => {
      handleWsMessage(msg);
      const item: FeedItem = {
        id: Math.random().toString(36).slice(2),
        type: msg.type,
        message: formatMessage(msg),
        timestamp: new Date(),
      };
      setFeed((prev) => [item, ...prev].slice(0, 30));
    },
  });

  function formatMessage(msg: WsMessage): string {
    switch (msg.type) {
      case "heartbeat":
        return `Heartbeat · ${msg.connections ?? 0} connected`;
      case "data_ingested":
        return `${msg.count?.toLocaleString()} data points ingested`;
      case "anomalies_detected":
        return `${msg.count} anomalies in ${msg.metric_name}`;
      case "connected":
        return "Connected to live feed";
      default:
        return msg.type;
    }
  }

  return (
    <div className="card h-full">
      <div className="card-header">
        <h3 className="font-semibold text-white flex items-center gap-2">
          <Activity className="w-4 h-4 text-brand-400" />
          Live Feed
        </h3>
        <div className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${isConnected ? "bg-green-400 animate-pulse" : "bg-gray-600"}`}
          />
          <span className="text-xs text-gray-400">{isConnected ? "Live" : "Offline"}</span>
        </div>
      </div>
      <div className="divide-y divide-slate-800 max-h-[380px] overflow-y-auto">
        {!activeDataset ? (
          <p className="text-sm text-gray-400 text-center py-8">
            Select a dataset to see live events
          </p>
        ) : feed.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-8">
            Waiting for events...
          </p>
        ) : (
          feed.map((item) => (
            <div key={item.id} className="px-4 py-2.5 flex items-center gap-3 animate-fade-in">
              <span className="w-2 h-2 rounded-full bg-brand-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-200 truncate">{item.message}</p>
              </div>
              <span className="text-xs text-gray-500 shrink-0">
                {format(item.timestamp, "HH:mm:ss")}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
