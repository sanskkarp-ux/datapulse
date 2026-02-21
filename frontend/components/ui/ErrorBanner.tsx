// ErrorBanner.tsx
"use client";

import { AlertCircle, RefreshCw } from "lucide-react";

interface Props {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorBanner({ title = "Error", message, onRetry }: Props) {
  return (
    <div className="flex items-start gap-3 p-4 rounded-xl bg-red-400/10 border border-red-400/20 animate-fade-in">
      <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-red-400">{title}</p>
        <p className="text-xs text-gray-400 mt-0.5">{message}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="flex items-center gap-1 text-xs text-gray-400 hover:text-white transition-colors shrink-0"
        >
          <RefreshCw className="w-3 h-3" />
          Retry
        </button>
      )}
    </div>
  );
}
