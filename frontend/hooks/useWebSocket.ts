/**
 * WebSocket hook for real-time dataset updates.
 */

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { WsMessage } from "@/types";

const WS_BASE = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000";

interface UseWebSocketOptions {
  onMessage?: (msg: WsMessage) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  reconnectDelay?: number;
  maxReconnects?: number;
}

interface WebSocketState {
  isConnected: boolean;
  lastMessage: WsMessage | null;
  reconnectCount: number;
  send: (data: unknown) => void;
}

export function useDatasetWebSocket(
  datasetId: string | null,
  options: UseWebSocketOptions = {}
): WebSocketState {
  const {
    onMessage,
    onConnect,
    onDisconnect,
    reconnectDelay = 3000,
    maxReconnects = 10,
  } = options;

  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WsMessage | null>(null);
  const [reconnectCount, setReconnectCount] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);

  const connect = useCallback(() => {
    if (!datasetId || !isMountedRef.current) return;

    const url = `${WS_BASE}/ws/${datasetId}`;

    try {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!isMountedRef.current) return;
        setIsConnected(true);
        setReconnectCount(0);
        onConnect?.();
        // Subscribe to updates
        ws.send(JSON.stringify({ type: "subscribe" }));
      };

      ws.onmessage = (event) => {
        if (!isMountedRef.current) return;
        try {
          const msg: WsMessage = JSON.parse(event.data);
          setLastMessage(msg);
          onMessage?.(msg);
        } catch (e) {
          console.error("WS parse error:", e);
        }
      };

      ws.onclose = () => {
        if (!isMountedRef.current) return;
        setIsConnected(false);
        onDisconnect?.();

        // Reconnect with backoff
        setReconnectCount((prev) => {
          if (prev < maxReconnects) {
            const delay = reconnectDelay * Math.min(1 + prev * 0.5, 4);
            reconnectTimerRef.current = setTimeout(connect, delay);
            return prev + 1;
          }
          return prev;
        });
      };

      ws.onerror = (err) => {
        console.error("WebSocket error:", err);
        ws.close();
      };
    } catch (err) {
      console.error("Failed to create WebSocket:", err);
    }
  }, [datasetId, onConnect, onDisconnect, onMessage, reconnectDelay, maxReconnects]);

  useEffect(() => {
    isMountedRef.current = true;
    if (datasetId) {
      connect();
    }

    return () => {
      isMountedRef.current = false;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [datasetId, connect]);

  const send = useCallback((data: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  return { isConnected, lastMessage, reconnectCount, send };
}
