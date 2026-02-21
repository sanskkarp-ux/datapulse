"""WebSocket connection manager for real-time updates."""

import asyncio
import json
from datetime import datetime
from typing import Dict, Optional, Set
from uuid import UUID

import redis.asyncio as aioredis
import structlog

from app.core.config import settings

logger = structlog.get_logger(__name__)


class ConnectionManager:
    """Manages WebSocket connections and broadcasts."""

    def __init__(self):
        # {dataset_id: {websocket}}
        self._connections: Dict[str, Set] = {}
        self._redis: Optional[aioredis.Redis] = None
        self._pubsub_task: Optional[asyncio.Task] = None

    async def startup(self):
        """Initialize Redis pub/sub for multi-worker support."""
        try:
            self._redis = await aioredis.from_url(
                settings.REDIS_URL, encoding="utf-8", decode_responses=True
            )
            self._pubsub_task = asyncio.create_task(self._listen_to_redis())
            logger.info("websocket_manager_started")
        except Exception as e:
            logger.error("redis_connection_failed", error=str(e))

    async def shutdown(self):
        """Clean up connections."""
        if self._pubsub_task:
            self._pubsub_task.cancel()
        if self._redis:
            await self._redis.close()
        logger.info("websocket_manager_stopped")

    async def connect(self, websocket, dataset_id: str):
        """Register a WebSocket connection."""
        await websocket.accept()
        if dataset_id not in self._connections:
            self._connections[dataset_id] = set()
        self._connections[dataset_id].add(websocket)
        total = sum(len(v) for v in self._connections.values())
        logger.info("ws_connected", dataset_id=dataset_id, total_connections=total)

    async def disconnect(self, websocket, dataset_id: str):
        """Remove a WebSocket connection."""
        if dataset_id in self._connections:
            self._connections[dataset_id].discard(websocket)
            if not self._connections[dataset_id]:
                del self._connections[dataset_id]
        logger.info("ws_disconnected", dataset_id=dataset_id)

    async def broadcast_to_dataset(self, dataset_id: str, message: dict):
        """Broadcast message to all connections for a dataset."""
        if dataset_id not in self._connections:
            return

        disconnected = set()
        message_str = json.dumps(message, default=str)

        for ws in self._connections[dataset_id].copy():
            try:
                await ws.send_text(message_str)
            except Exception:
                disconnected.add(ws)

        # Clean up dead connections
        for ws in disconnected:
            self._connections[dataset_id].discard(ws)

    async def broadcast_global(self, message: dict):
        """Broadcast to ALL connected clients."""
        message_str = json.dumps(message, default=str)
        for dataset_id, connections in list(self._connections.items()):
            disconnected = set()
            for ws in connections.copy():
                try:
                    await ws.send_text(message_str)
                except Exception:
                    disconnected.add(ws)
            for ws in disconnected:
                connections.discard(ws)

    async def publish_to_redis(self, channel: str, message: dict):
        """Publish message via Redis for multi-worker broadcast."""
        if self._redis:
            try:
                await self._redis.publish(channel, json.dumps(message, default=str))
            except Exception as e:
                logger.error("redis_publish_failed", error=str(e))

    async def _listen_to_redis(self):
        """Listen for messages from Redis pub/sub (multi-worker support)."""
        if not self._redis:
            return

        pubsub = self._redis.pubsub()
        await pubsub.psubscribe("datapulse:*")

        try:
            async for message in pubsub.listen():
                if message["type"] == "pmessage":
                    try:
                        channel = message["channel"]
                        data = json.loads(message["data"])
                        dataset_id = channel.split(":")[-1]
                        await self.broadcast_to_dataset(dataset_id, data)
                    except Exception as e:
                        logger.error("redis_message_error", error=str(e))
        except asyncio.CancelledError:
            await pubsub.punsubscribe()

    @property
    def connection_count(self) -> int:
        return sum(len(v) for v in self._connections.values())


ws_manager = ConnectionManager()
