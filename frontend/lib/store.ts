/**
 * Global application state with Zustand.
 */

import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { Dataset, Anomaly, WsMessage } from "@/types";

interface Notification {
  id: string;
  type: "info" | "warning" | "error" | "success";
  title: string;
  message: string;
  timestamp: Date;
}

interface AppState {
  // Active dataset
  activeDataset: Dataset | null;
  setActiveDataset: (dataset: Dataset | null) => void;

  // Active metric
  activeMetric: string | null;
  setActiveMetric: (metric: string | null) => void;

  // Real-time anomaly alerts
  liveAnomalies: Anomaly[];
  addLiveAnomaly: (anomaly: Anomaly) => void;
  clearLiveAnomalies: () => void;

  // Notifications
  notifications: Notification[];
  addNotification: (n: Omit<Notification, "id" | "timestamp">) => void;
  removeNotification: (id: string) => void;

  // WebSocket incoming message handler
  handleWsMessage: (msg: WsMessage) => void;

  // Live data refresh trigger
  refreshTrigger: number;
  triggerRefresh: () => void;
}

export const useAppStore = create<AppState>()(
  devtools(
    (set, get) => ({
      activeDataset: null,
      setActiveDataset: (dataset) => set({ activeDataset: dataset, activeMetric: null }),

      activeMetric: null,
      setActiveMetric: (metric) => set({ activeMetric: metric }),

      liveAnomalies: [],
      addLiveAnomaly: (anomaly) =>
        set((state) => ({
          liveAnomalies: [anomaly, ...state.liveAnomalies].slice(0, 50),
        })),
      clearLiveAnomalies: () => set({ liveAnomalies: [] }),

      notifications: [],
      addNotification: (n) =>
        set((state) => ({
          notifications: [
            {
              ...n,
              id: Math.random().toString(36).slice(2),
              timestamp: new Date(),
            },
            ...state.notifications,
          ].slice(0, 20),
        })),
      removeNotification: (id) =>
        set((state) => ({
          notifications: state.notifications.filter((n) => n.id !== id),
        })),

      handleWsMessage: (msg: WsMessage) => {
        const { addNotification, triggerRefresh } = get();

        switch (msg.type) {
          case "anomalies_detected":
            addNotification({
              type: "warning",
              title: "Anomalies Detected",
              message: `${msg.count} anomalies found in ${msg.metric_name || "dataset"}`,
            });
            triggerRefresh();
            break;

          case "data_ingested":
            addNotification({
              type: "success",
              title: "Data Ingested",
              message: `${msg.count?.toLocaleString()} new data points added`,
            });
            triggerRefresh();
            break;

          default:
            break;
        }
      },

      refreshTrigger: 0,
      triggerRefresh: () =>
        set((state) => ({ refreshTrigger: state.refreshTrigger + 1 })),
    }),
    { name: "DataPulse" }
  )
);
