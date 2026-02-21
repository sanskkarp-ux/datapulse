"use client";

import { useState } from "react";
import useSWR from "swr";
import { getDatasets, createDataset, deleteDataset } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { formatRelative } from "@/lib/utils";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { Skeleton } from "@/components/ui/Skeleton";
import { Plus, Trash2, Database, ExternalLink } from "lucide-react";
import type { DatasetCreate } from "@/types";

export default function DatasetsPage() {
  const { setActiveDataset } = useAppStore();
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<DatasetCreate>({
    name: "",
    description: "",
    source: "",
    category: "general",
  });

  const { data: datasets, error, isLoading, mutate } = useSWR(
    "/datasets",
    () => getDatasets({ limit: 100 })
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await createDataset(form);
      setForm({ name: "", description: "", source: "", category: "general" });
      setShowCreate(false);
      mutate();
    } catch (e: any) {
      alert(e.detail || "Failed to create dataset");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete dataset "${name}" and all its data?`)) return;
    try {
      await deleteDataset(id);
      mutate();
    } catch (e: any) {
      alert(e.detail || "Failed to delete dataset");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Datasets</h1>
          <p className="text-gray-400 text-sm mt-1">Manage your data sources</p>
        </div>
        <button
          className="btn-primary"
          onClick={() => setShowCreate(!showCreate)}
        >
          <Plus className="w-4 h-4" />
          New Dataset
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="card p-5 animate-fade-in">
          <h3 className="font-semibold text-white mb-4">Create Dataset</h3>
          <form onSubmit={handleCreate} className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="text-sm text-gray-400 block mb-1">Name *</label>
              <input
                className="input"
                required
                placeholder="Production Metrics"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <label className="text-sm text-gray-400 block mb-1">Description</label>
              <input
                className="input"
                placeholder="Brief description..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm text-gray-400 block mb-1">Source</label>
              <input
                className="input"
                placeholder="Prometheus, Kafka, CSV..."
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm text-gray-400 block mb-1">Category</label>
              <select
                className="input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="general">General</option>
                <option value="infrastructure">Infrastructure</option>
                <option value="business">Business</option>
                <option value="iot">IoT</option>
                <option value="finance">Finance</option>
              </select>
            </div>
            <div className="col-span-2 flex gap-3 justify-end">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setShowCreate(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={creating}>
                {creating ? "Creating..." : "Create Dataset"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Error */}
      {error && (
        <ErrorBanner
          title="Failed to load datasets"
          message={error.detail}
          onRetry={() => mutate()}
        />
      )}

      {/* Dataset list */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {datasets?.length === 0 && (
            <div className="card p-12 text-center">
              <Database className="w-10 h-10 text-gray-600 mx-auto mb-3" />
              <p className="text-gray-400">No datasets yet. Create one to get started.</p>
            </div>
          )}
          {datasets?.map((ds) => (
            <div
              key={ds.id}
              className="card p-4 flex items-center justify-between hover:border-slate-700 transition-colors cursor-pointer"
              onClick={() => setActiveDataset(ds)}
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-brand-600/20 flex items-center justify-center">
                  <Database className="w-5 h-5 text-brand-400" />
                </div>
                <div>
                  <p className="font-medium text-white">{ds.name}</p>
                  <p className="text-sm text-gray-400">
                    {ds.description || "No description"} ·{" "}
                    <span className="text-gray-500">{formatRelative(ds.created_at)}</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="badge bg-slate-800 text-gray-400">{ds.category}</span>
                <button
                  className="btn-danger p-2"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(ds.id, ds.name);
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
