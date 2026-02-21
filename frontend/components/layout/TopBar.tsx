"use client";

import { Bell, Wifi, WifiOff } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useDatasetWebSocket } from "@/hooks/useWebSocket";
import { useState } from "react";

export function TopBar() {
  const { activeDataset, notifications, removeNotification } = useAppStore();
  const [showNotifs, setShowNotifs] = useState(false);

  const { isConnected } = useDatasetWebSocket(activeDataset?.id ?? null);

  const unread = notifications.length;

  return (
    <header className="h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6 shrink-0">
      <div>
        {activeDataset && (
          <p className="text-sm text-gray-300">
            Active:{" "}
            <span className="text-brand-400 font-medium">{activeDataset.name}</span>
          </p>
        )}
      </div>

      <div className="flex items-center gap-4">
        {/* WS indicator */}
        <div className="flex items-center gap-1.5">
          {isConnected ? (
            <>
              <Wifi className="w-4 h-4 text-green-400" />
              <span className="text-xs text-green-400">Live</span>
            </>
          ) : (
            <>
              <WifiOff className="w-4 h-4 text-gray-500" />
              <span className="text-xs text-gray-500">Offline</span>
            </>
          )}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            className="relative p-2 rounded-lg hover:bg-slate-800 text-gray-400 hover:text-white transition-colors"
            onClick={() => setShowNotifs(!showNotifs)}
          >
            <Bell className="w-5 h-5" />
            {unread > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-brand-500 rounded-full text-[10px] text-white flex items-center justify-center font-bold">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 top-12 w-80 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl z-50 overflow-hidden animate-fade-in">
              <div className="px-4 py-3 border-b border-slate-800 flex justify-between items-center">
                <p className="text-sm font-medium text-white">Notifications</p>
                {unread > 0 && (
                  <button
                    className="text-xs text-gray-400 hover:text-white"
                    onClick={() => notifications.forEach((n) => removeNotification(n.id))}
                  >
                    Clear all
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-6">No notifications</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className="px-4 py-3 border-b border-slate-800 hover:bg-slate-800/50 flex justify-between"
                    >
                      <div>
                        <p className="text-sm font-medium text-white">{n.title}</p>
                        <p className="text-xs text-gray-400">{n.message}</p>
                      </div>
                      <button
                        onClick={() => removeNotification(n.id)}
                        className="text-gray-600 hover:text-gray-400 ml-2"
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
