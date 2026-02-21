"""WebSocket endpoint routes."""

import asyncio
import json
from datetime import datetime

import structlog
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.config import settings
from app.websockets.manager import ws_manager

logger = structlog.get_logger(__name__)
ws_router = APIRouter()


@ws_router.websocket("/ws/{dataset_id}")
async def websocket_endpoint(websocket: WebSocket, dataset_id: str):
    """WebSocket endpoint for real-time dataset updates."""
    await ws_manager.connect(websocket, dataset_id)

    try:
        # Send initial connection ack
        await websocket.send_json({
            "type": "connected",
            "dataset_id": dataset_id,
            "timestamp": datetime.utcnow().isoformat(),
        })

        # Heartbeat + message loop
        while True:
            try:
                # Wait for message with timeout for heartbeat
                data = await asyncio.wait_for(
                    websocket.receive_text(),
                    timeout=settings.WS_HEARTBEAT_INTERVAL,
                )
                message = json.loads(data)

                if message.get("type") == "ping":
                    await websocket.send_json({
                        "type": "pong",
                        "timestamp": datetime.utcnow().isoformat(),
                    })
                elif message.get("type") == "subscribe":
                    await websocket.send_json({
                        "type": "subscribed",
                        "dataset_id": dataset_id,
                        "timestamp": datetime.utcnow().isoformat(),
                    })

            except asyncio.TimeoutError:
                # Send heartbeat
                try:
                    await websocket.send_json({
                        "type": "heartbeat",
                        "timestamp": datetime.utcnow().isoformat(),
                        "connections": ws_manager.connection_count,
                    })
                except Exception:
                    break

    except WebSocketDisconnect:
        logger.info("ws_client_disconnected", dataset_id=dataset_id)
    except Exception as e:
        logger.error("ws_error", dataset_id=dataset_id, error=str(e))
    finally:
        await ws_manager.disconnect(websocket, dataset_id)
