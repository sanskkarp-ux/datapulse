"use client";

import { Database } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { formatRelative, cn } from "@/lib/utils";
import type { Dataset } from "@/types";

interface Props {
  datasets: Dataset[];
}

export function DatasetList({ datasets }: Props) {
  const { activeDataset, setActiveDataset } = useAppStore();

  return (
    <div className="card h-full">
      <div className="card-header">
        <h3 className="font-semibold text-white">Datasets</h3>
        <span className="badge bg-slate-800 text-gray-400">{datasets.length}</span>
      </div>
      <div className="divide-y divide-slate-800 max-h-[380px] overflow-y-auto">
        {datasets.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-8">No datasets yet</p>
        ) : (
          datasets.map((ds) => (
            <button
              key={ds.id}
              onClick={() => setActiveDataset(ds)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-800/50 transition-colors",
                activeDataset?.id === ds.id && "bg-brand-600/10"
              )}
            >
              <Database
                className={cn(
                  "w-4 h-4 shrink-0",
                  activeDataset?.id === ds.id ? "text-brand-400" : "text-gray-500"
                )}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white truncate">{ds.name}</p>
                <p className="text-xs text-gray-400">{formatRelative(ds.created_at)}</p>
              </div>
              <span className="badge bg-slate-800 text-gray-500 shrink-0">{ds.category}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
