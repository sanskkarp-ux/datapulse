"use client";

import { useEffect } from "react";
import { useAppStore } from "@/lib/store";
import { cn, severityColor } from "@/lib/utils";
import { X, CheckCircle, AlertTriangle, AlertCircle, Info } from "lucide-react";

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { notifications, removeNotification } = useAppStore();

  // Auto-dismiss after 5s
  useEffect(() => {
    const timers = notifications.map((n) =>
      setTimeout(() => removeNotification(n.id), 5000)
    );
    return () => timers.forEach(clearTimeout);
  }, [notifications, removeNotification]);

  const icons = {
    success: <CheckCircle className="w-4 h-4 text-green-400" />,
    warning: <AlertTriangle className="w-4 h-4 text-yellow-400" />,
    error: <AlertCircle className="w-4 h-4 text-red-400" />,
    info: <Info className="w-4 h-4 text-brand-400" />,
  };

  return (
    <>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80">
        {notifications.slice(0, 5).map((n) => (
          <div
            key={n.id}
            className="card p-3 flex items-start gap-3 shadow-2xl animate-slide-up"
          >
            {icons[n.type]}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white">{n.title}</p>
              <p className="text-xs text-gray-400 truncate">{n.message}</p>
            </div>
            <button
              onClick={() => removeNotification(n.id)}
              className="text-gray-500 hover:text-white transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
