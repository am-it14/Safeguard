"""
Supabase Storage service for immutable evidence upload.
"""
import os
import hashlib
import json
from datetime import datetime, timezone
from typing import Dict, Any, Optional
from supabase import create_client, Client

_supabase: Optional[Client] = None
BUCKET_NAME = "evidence"


def _get_client() -> Client:
    global _supabase
    if _supabase is None:
        url = os.getenv("SUPABASE_URL")
        key = os.getenv("SUPABASE_ANON_KEY")
        if not url or not key:
            raise ValueError("SUPABASE_URL and SUPABASE_ANON_KEY must be set")
        _supabase = create_client(url, key)
    return _supabase


def _ensure_bucket_exists(client: Client):
    """Create bucket if it doesn't exist."""
    try:
        buckets = client.storage.list_buckets()
        bucket_names = [b.name for b in buckets]
        if BUCKET_NAME not in bucket_names:
            client.storage.create_bucket(
                BUCKET_NAME,
                options={"public": False, "file_size_limit": 52428800}  # 50MB
            )
    except Exception:
        pass  # Bucket may already exist


def upload_evidence(
    file_bytes: bytes,
    filename: str,
    session_id: str,
    trigger_type: str,
    content_type: str = "audio/webm",
) -> Dict[str, Any]:
    """
    Uploads evidence to Supabase Storage with integrity metadata.
    Returns upload metadata including signed URL.
    """
    client = _get_client()
    _ensure_bucket_exists(client)

    # Calculate checksum
    sha256 = hashlib.sha256(file_bytes).hexdigest()
    timestamp = datetime.now(timezone.utc).isoformat()
    file_size = len(file_bytes)

    # Store path: sessions/<session_id>/<timestamp>_<filename>
    safe_ts = timestamp.replace(":", "-").replace(".", "-")
    storage_path = f"sessions/{session_id}/{safe_ts}_{filename}"

    # Upload to Supabase
    client.storage.from_(BUCKET_NAME).upload(
        storage_path,
        file_bytes,
        file_options={"content-type": content_type, "upsert": False},
    )

    # Generate signed URL (valid 24 hours)
    signed = client.storage.from_(BUCKET_NAME).create_signed_url(
        storage_path, expires_in=86400
    )
    signed_url = signed.get("signedURL", signed.get("signedUrl", ""))

    # Store metadata in Supabase DB
    metadata = {
        "session_id": session_id,
        "filename": filename,
        "storage_path": storage_path,
        "sha256_checksum": sha256,
        "file_size_bytes": file_size,
        "trigger_type": trigger_type,
        "uploaded_at": timestamp,
        "signed_url": signed_url,
        "content_type": content_type,
    }

    try:
        client.table("evidence_metadata").insert(metadata).execute()
    except Exception:
        pass  # Non-critical if DB insert fails for demo

    return {
        "storage_path": storage_path,
        "sha256_checksum": sha256,
        "file_size_bytes": file_size,
        "uploaded_at": timestamp,
        "signed_url": signed_url,
        "trigger_type": trigger_type,
    }
