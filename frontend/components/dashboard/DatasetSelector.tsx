"use client";

import useSWR from "swr";
import { getDatasets } from "@/lib/api";
import { useAppStore } from "@/lib/store";

export function DatasetSelector() {
  const { activeDataset, setActiveDataset } = useAppStore();
  const { data: datasets } = useSWR("/datasets", () => getDatasets());

  return (
    <select
      className="input w-56"
      value={activeDataset?.id ?? ""}
      onChange={(e) => {
        const ds = datasets?.find((d) => d.id === e.target.value);
        setActiveDataset(ds ?? null);
      }}
    >
      <option value="">Select Dataset...</option>
      {datasets?.map((ds) => (
        <option key={ds.id} value={ds.id}>
          {ds.name}
        </option>
      ))}
    </select>
  );
}
