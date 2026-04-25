"""
SafeWalk router — Dead Man's Switch with WebSocket real-time updates.
"""
import asyncio
import uuid
import os
from datetime import datetime, timezone
from typing import Dict, Optional
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, UploadFile, File, Form, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from services.storage_service import upload_evidence
from services.gemini_service import summarize_evidence

router = APIRouter(prefix="/api", tags=["safewalk"])

# ─── In-memory session store ────────────────────────────────────────────────
# { session_id: { timer_seconds, safe_code, armed, ws, task, triggered } }
_sessions: Dict[str, dict] = {}
_websockets: Dict[str, list] = {}


# ─── Models ─────────────────────────────────────────────────────────────────
class StartSessionRequest(BaseModel):
    timer_minutes: int = 10
    safe_code: str


class CheckInRequest(BaseModel):
    session_id: str
    safe_code: str


# ─── Helpers ─────────────────────────────────────────────────────────────────
async def _broadcast(session_id: str, message: dict):
    connections = _websockets.get(session_id, [])
    dead = []
    for ws in connections:
        try:
            await ws.send_json(message)
        except Exception:
            dead.append(ws)
    for ws in dead:
        connections.remove(ws)


async def _run_timer(session_id: str, total_seconds: int):
    """Countdown timer that auto-triggers on expiry."""
    remaining = total_seconds
    while remaining > 0:
        session = _sessions.get(session_id)
        if not session or not session.get("armed"):
            return
        await _broadcast(session_id, {
            "type": "tick",
            "remaining": remaining,
            "total": total_seconds,
            "percent": round((remaining / total_seconds) * 100, 1),
        })
        await asyncio.sleep(1)
        remaining -= 1

    # Timer expired — trigger alert
    session = _sessions.get(session_id)
    if session and session.get("armed") and not session.get("triggered"):
        session["triggered"] = True
        session["armed"] = False
        session["trigger_type"] = "TIMER_EXPIRED"
        await _broadcast(session_id, {
            "type": "triggered",
            "reason": "TIMER_EXPIRED",
            "message": "⚠️ Check-in timer expired — evidence recording initiated",
        })


# ─── REST Endpoints ──────────────────────────────────────────────────────────
@router.post("/sessions/start")
async def start_session(body: StartSessionRequest):
    session_id = str(uuid.uuid4())
    total_seconds = body.timer_minutes * 60
    _sessions[session_id] = {
        "timer_minutes": body.timer_minutes,
        "safe_code": body.safe_code,
        "armed": False,
        "triggered": False,
        "trigger_type": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "uploads": [],
    }
    return {
        "session_id": session_id,
        "timer_minutes": body.timer_minutes,
        "total_seconds": total_seconds,
        "message": "Session created. Connect WebSocket then arm.",
    }


@router.post("/sessions/arm")
async def arm_session(body: dict):
    session_id = body.get("session_id")
    session = _sessions.get(session_id)
    if not session:
        raise HTTPException(404, "Session not found")
    if session.get("armed"):
        raise HTTPException(400, "Already armed")

    session["armed"] = True
    session["triggered"] = False

    total_seconds = session["timer_minutes"] * 60
    task = asyncio.create_task(_run_timer(session_id, total_seconds))
    session["_task"] = task

    return {"message": f"Armed ✅ — {session['timer_minutes']} min timer started", "session_id": session_id}


@router.post("/sessions/checkin")
async def check_in(body: CheckInRequest):
    session = _sessions.get(body.session_id)
    if not session:
        raise HTTPException(404, "Session not found")
    if session.get("triggered"):
        raise HTTPException(400, "Session already triggered — evidence upload in progress")

    if session["safe_code"] != body.safe_code:
        # Wrong code — trigger!
        session["armed"] = False
        session["triggered"] = True
        session["trigger_type"] = "WRONG_CODE"
        await _broadcast(body.session_id, {
            "type": "triggered",
            "reason": "WRONG_CODE",
            "message": "🚨 Incorrect safe code — duress signal detected",
        })
        return JSONResponse(status_code=200, content={
            "disarmed": False,
            "triggered": True,
            "message": "Duress code detected — help is being activated",
        })

    # Correct code — disarm
    session["armed"] = False
    task = session.pop("_task", None)
    if task:
        task.cancel()

    await _broadcast(body.session_id, {
        "type": "disarmed",
        "message": "✅ Safe code accepted — you're safe!",
    })

    return {"disarmed": True, "message": "Session disarmed successfully"}


@router.post("/sessions/scream-trigger")
async def scream_trigger(body: dict):
    """Called by frontend when YAMNet detects a scream."""
    session_id = body.get("session_id")
    confidence = body.get("confidence", 0.0)
    session = _sessions.get(session_id)
    if not session:
        raise HTTPException(404, "Session not found")
    if session.get("triggered"):
        return {"message": "Already triggered"}

    session["armed"] = False
    session["triggered"] = True
    session["trigger_type"] = "SCREAM_DETECTED"
    task = session.pop("_task", None)
    if task:
        task.cancel()

    await _broadcast(session_id, {
        "type": "triggered",
        "reason": "SCREAM_DETECTED",
        "confidence": confidence,
        "message": f"🚨 Distress sound detected ({confidence:.0%} confidence) — recording started",
    })

    return {"triggered": True, "trigger_type": "SCREAM_DETECTED"}


@router.post("/upload-evidence")
async def upload_evidence_endpoint(
    session_id: str = Form(...),
    trigger_type: str = Form(...),
    file: UploadFile = File(...),
):
    session = _sessions.get(session_id)
    if not session:
        raise HTTPException(404, "Session not found")

    file_bytes = await file.read()
    if len(file_bytes) == 0:
        raise HTTPException(400, "Empty file")

    result = upload_evidence(
        file_bytes=file_bytes,
        filename=file.filename or "recording.webm",
        session_id=session_id,
        trigger_type=trigger_type,
        content_type=file.content_type or "audio/webm",
    )

    # Generate AI summary
    ai_summary = None
    try:
        ai_summary = summarize_evidence(
            audio_description=f"Audio recording ({len(file_bytes)/1024:.1f}KB) captured automatically",
            trigger_type=trigger_type.replace("_", " ").title(),
        )
    except Exception:
        pass

    upload_record = {**result, "ai_summary": ai_summary}
    session.setdefault("uploads", []).append(upload_record)

    await _broadcast(session_id, {
        "type": "evidence_uploaded",
        "upload": upload_record,
    })

    return upload_record


@router.get("/sessions/{session_id}")
async def get_session(session_id: str):
    session = _sessions.get(session_id)
    if not session:
        raise HTTPException(404, "Session not found")
    return {
        "session_id": session_id,
        "armed": session.get("armed"),
        "triggered": session.get("triggered"),
        "trigger_type": session.get("trigger_type"),
        "uploads": session.get("uploads", []),
        "created_at": session.get("created_at"),
    }


# ─── WebSocket ───────────────────────────────────────────────────────────────
@router.websocket("/ws/status/{session_id}")
async def websocket_status(websocket: WebSocket, session_id: str):
    await websocket.accept()
    _websockets.setdefault(session_id, []).append(websocket)
    try:
        while True:
            await websocket.receive_text()  # Keep alive
    except WebSocketDisconnect:
        conns = _websockets.get(session_id, [])
        if websocket in conns:
            conns.remove(websocket)
