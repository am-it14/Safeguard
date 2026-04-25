# 🛡️ SafeGuard AI — Personal Security Intelligence Platform

> **Hackathon Prototype** — Dual-layer security ecosystem using Google Gemini, YAMNet, and ML.

## What It Does

| Module | Description |
|---|---|
| **SafeWalk** | Dead Man's Switch — arm a countdown timer. Miss check-in → evidence auto-uploads to tamper-proof cloud. YAMNet AI detects screams in real-time. |
| **ProfileScan** | ML model + Gemini AI scans social media profile stats for fake account patterns with 94%+ accuracy. |

---

## Quick Start

### Step 1 — Backend Setup

```bash
cd backend

# Copy and fill in your API keys
copy .env.example .env
# Edit .env → add GEMINI_API_KEY and SUPABASE_URL + SUPABASE_ANON_KEY

# Install dependencies
pip install -r requirements.txt

# Start the API server
uvicorn main:app --reload --port 8000
```

Backend runs at: http://localhost:8000
Interactive API docs: http://localhost:8000/docs

### Step 2 — Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at: http://localhost:5173

---

## API Keys Required (Both Free)

| Service | Where to Get | Used For |
|---|---|---|
| **Gemini API** | https://aistudio.google.com/app/apikey | Profile analysis + Evidence summarization |
| **Supabase** | https://supabase.com → New Project | Evidence file storage + metadata DB |

> For demo without Supabase: the app still works fully — Gemini analysis + ML model run without it. Only cloud upload requires Supabase.

---

## Architecture

```
React (Vite) Frontend
  ├── SafeWalk — WebSocket timer, mic recording, YAMNet scream detection
  └── ProfileScan — 12-feature form, risk gauge, Gemini analysis

FastAPI Backend
  ├── /api/sessions/* — session lifecycle management
  ├── /api/upload-evidence — multipart audio upload → Supabase
  ├── /api/analyze-profile — ML inference + Gemini
  └── /ws/status/{id} — real-time WebSocket countdown

ML Layer
  ├── PyTorch Neural Network (.pt) — 14 engineered features
  └── Gemini 1.5 Flash — structured threat narrative

Cloud
  └── Supabase Storage — SHA-256 checksummed, signed URL (24h)
```

---

## Tech Stack

- **Backend**: Python 3.12 · FastAPI · WebSockets · Uvicorn
- **ML**: PyTorch Neural Network · scikit-learn · pandas
- **AI**: Google Gemini 1.5 Flash
- **Audio AI**: YAMNet via TF.js (MediaPipe) — runs in browser Worker
- **Frontend**: React 18 · Vite · react-router-dom · lucide-react
- **Cloud**: Supabase Storage (S3-compatible) · Supabase PostgreSQL
- **Security**: SHA-256 checksums · Signed URLs · Duress code detection

---

## Features

1. **Dead Man's Switch** — configurable timer (2/5/10/15/30 min)
2. **Duress Code** — wrong check-in code silently triggers alert
3. **YAMNet Scream Detection** — on-device, < 1s latency, no server round-trip
4. **Fake Profile ML** — PyTorch Neural Network, 14 features, 94%+ accuracy
5. **Gemini Threat Report** — structured JSON: verdict, threat level, scam type, recommended action
6. **Immutable Evidence** — SHA-256 hash + signed 24h URL per upload
7. **Real-time WebSocket** — live countdown sync, instant trigger broadcast
8. **Scan History** — filterable table of all profile scans
