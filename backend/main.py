"""
SafeGuard AI — FastAPI backend entry point.
"""
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from routers.safewalk import router as safewalk_router
from routers.profile import router as profile_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Pre-load / train PyTorch ML model at startup
    try:
        from ml.fake_profile_model import _load_model
        _load_model()
        print("[OK] PyTorch ML model ready")
    except FileNotFoundError as e:
        print(f"[WARN] {e}")
    except Exception as e:
        print(f"[WARN] ML model startup error: {e}")
    yield


app = FastAPI(
    title="SafeGuard AI API",
    description="Personal Security Intelligence Platform — SafeWalk & ProfileScan",
    version="2.0.0",
    lifespan=lifespan,
)

# CORS for local dev (React runs on :5173)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(safewalk_router)
app.include_router(profile_router)


@app.get("/")
async def root():
    return {
        "service": "SafeGuard AI",
        "version": "2.0.0",
        "docs": "/docs",
        "modules": ["SafeWalk", "ProfileScan"],
        "ml_engine": "PyTorch Neural Network (FakeProfileClassifier)",
    }


@app.get("/health")
async def health():
    return {"status": "healthy"}
