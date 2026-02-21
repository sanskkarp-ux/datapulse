"use client";

import { useState } from "react";
import useSWR from "swr";
import { getDatasets, ingestData } from "@/lib/api";
import { generateMockTimeSeries } from "@/lib/utils";
import { Upload, Zap } from "lucide-react";

export default function IngestPage() {
  const { data: datasets } = useSWR("/datasets", () => getDatasets());
  const [selectedDataset, setSelectedDataset] = useState("");
  const [metricName, setMetricName] = useState("cpu_usage");
  const [pointCount, setPointCount] = useState(1000);
  const [ingesting, setIngesting] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const handleIngestMock = async () => {
    if (!selectedDataset) return alert("Select a dataset");
    setIngesting(true);
    setResult(null);
    try {
      const points = generateMockTimeSeries(metricName, pointCount, 50, 20);
      const res = await ingestData(selectedDataset, points);
      setResult(res.message);
    } catch (e: any) {
      setResult(`Error: ${e.detail || "Ingest failed"}`);
    } finally {
      setIngesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Data Ingest</h1>
        <p className="text-gray-400 text-sm mt-1">
          Push data into a dataset — supports 100k+ points per batch
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Mock data generator */}
        <div className="card">
          <div className="card-header">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-brand-400" />
              Generate Mock Data
            </h3>
          </div>
          <div className="card-body space-y-4">
            <div>
              <label className="text-sm text-gray-400 block mb-1">Target Dataset</label>
              <select
                className="input"
                value={selectedDataset}
                onChange={(e) => setSelectedDataset(e.target.value)}
              >
                <option value="">Select dataset...</option>
                {datasets?.map((ds) => (
                  <option key={ds.id} value={ds.id}>
                    {ds.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm text-gray-400 block mb-1">Metric Name</label>
              <input
                className="input"
                value={metricName}
                onChange={(e) => setMetricName(e.target.value)}
                placeholder="cpu_usage"
              />
            </div>
            <div>
              <label className="text-sm text-gray-400 block mb-1">
                Number of Points: <span className="text-brand-400">{pointCount.toLocaleString()}</span>
              </label>
              <input
                type="range"
                min={100}
                max={100000}
                step={100}
                value={pointCount}
                onChange={(e) => setPointCount(Number(e.target.value))}
                className="w-full accent-brand-500"
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>100</span>
                <span>100,000</span>
              </div>
            </div>
            {pointCount >= 10000 && (
              <p className="text-xs text-yellow-400 bg-yellow-400/10 border border-yellow-400/20 rounded-lg p-2">
                ⚡ Large ingest (&gt;10k points) will be processed asynchronously via Celery
              </p>
            )}
            <button
              className="btn-primary w-full justify-center"
              onClick={handleIngestMock}
              disabled={ingesting || !selectedDataset}
            >
              {ingesting ? "Ingesting..." : `Ingest ${pointCount.toLocaleString()} Points`}
            </button>
            {result && (
              <div
                className={`text-sm p-3 rounded-lg ${
                  result.startsWith("Error")
                    ? "bg-red-400/10 text-red-400 border border-red-400/20"
                    : "bg-green-400/10 text-green-400 border border-green-400/20"
                }`}
              >
                {result}
              </div>
            )}
          </div>
        </div>

        {/* API docs */}
        <div className="card">
          <div className="card-header">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-brand-400" />
              REST API Example
            </h3>
          </div>
          <div className="card-body">
            <pre className="text-xs text-gray-300 bg-slate-950 rounded-lg p-4 overflow-x-auto">
{`POST /api/v1/ingest
Content-Type: application/json

{
  "dataset_id": "your-dataset-uuid",
  "points": [
    {
      "metric_name": "cpu_usage",
      "value": 72.5,
      "timestamp": "2024-01-15T10:00:00Z",
      "tags": { "host": "server-01" }
    }
  ]
}

# Response (sync < 10k points):
{ "ingested": 1, "message": "..." }

# Response (async >= 10k points):
{ "ingested": 50000, "task_id": "abc123" }

# Check task status:
GET /api/v1/ingest/task/abc123`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
