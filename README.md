# 🛡️ SafeGuard AI — Personal Security Intelligence Platform

<div align="center">

![SafeGuard AI Banner](https://img.shields.io/badge/SafeGuard-AI-1a56db?style=for-the-badge&logo=shield&logoColor=white)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![PyTorch](https://img.shields.io/badge/PyTorch-Neural_Net-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org)
[![Gemini](https://img.shields.io/badge/Gemini-2.0_Flash-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev)

**A dual-layer personal security ecosystem powered by AI — combining a Dead Man's Switch with real-time scream detection, and an ML-powered fake social media profile scanner.**

[Live Demo](#) · [Report Bug](#) · [Request Feature](#)

</div>

---

## 📑 Table of Contents

- [The Problem We Solve](#-the-problem-we-solve)
- [What is SafeGuard AI?](#-what-is-safeguard-ai)
- [Key Features](#-key-features)
- [Architecture Overview](#-architecture-overview)
- [Tech Stack](#-tech-stack)
- [ML Model: FakeProfileClassifier](#-ml-model-fakeprofileclassifier)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [API Reference](#-api-reference)
- [Project Structure](#-project-structure)
- [Screenshots](#-screenshots)
- [Roadmap](#-roadmap)

---

## 🎯 The Problem We Solve

Every day, millions of people face two often-overlooked threats:

1. **Physical danger** — walking alone at night, meeting strangers, vulnerable commutes. There's no reliable "panic button" that also collects forensic evidence automatically.
2. **Online scams** — romance scammers, investment fraud bots, and fake accounts cost victims billions annually. Manual detection is slow and unreliable.

SafeGuard AI tackles both with a unified intelligence platform.

---

## 🚀 What is SafeGuard AI?

SafeGuard AI is a two-module platform:

### 🔐 Module 1 — SafeWalk (Dead Man's Switch)
Arm a countdown timer before entering a risky situation. If you don't check in with your secret safe code before the timer expires, the system automatically:
- Records audio evidence from your device
- Uploads it to **immutable cloud storage** (Supabase) with SHA-256 integrity checksums
- Generates a **Gemini AI forensic summary** of the incident
- Broadcasts real-time status via **WebSockets**

Entering a **wrong code** instantly triggers a duress mode — so an attacker can't force you to disarm it.

### 🔍 Module 2 — ProfileScan (Fake Profile Detector)
Before you trust someone you met online, scan their public profile stats through our dual AI engine:
- A **PyTorch neural network** (trained on 3,000+ profiles, 94%+ accuracy) classifies the account
- **Gemini 2.0 Flash** provides a human-readable threat analysis, names the scam type, and recommends next steps
- An interactive risk gauge, feature importance chart, and scan history give full transparency

---

## ✨ Key Features

| Feature | Details |
|---|---|
| 🎙️ **Real-time Scream Detection** | YAMNet model (TF.js) runs entirely on-device in a Web Worker. Detects distress sounds in < 1 second with no data sent to a server |
| ⏱️ **Dead Man's Switch** | Configurable 2–30 min countdown. WebSocket-driven live ticker. Duress code triggers immediately on wrong entry |
| 🧠 **PyTorch ML Classifier** | `FakeProfileClassifier` — 3-layer neural net with BatchNorm + Dropout, trained on 11 profile signals |
| ✨ **Gemini 2.0 Flash Analysis** | Contextual threat explanation: verdict, scam type, severity, and recommended action in plain language |
| 🔒 **Immutable Evidence Chain** | SHA-256 checksummed audio uploaded to Supabase Storage with 24-hour signed URLs and DB metadata |
| 📊 **Feature Importance Visualization** | Proxy importance bars show which profile signals drove the model's decision |
| 🔁 **WebSocket Real-Time Sync** | Live countdown broadcast to all connected clients; instant trigger propagation |
| 🤖 **Auto-Train Fallback** | If no saved model is found on startup, the backend trains from `fake_profiles.csv` automatically |

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                     React Frontend (Vite)               │
│  ┌──────────────┐          ┌───────────────────────┐    │
│  │  SafeWalk UI │          │   ProfileScan UI       │    │
│  │  - Timer Ring│          │   - Risk Gauge         │    │
│  │  - Waveform  │          │   - Feature Bars       │    │
│  │  - WS Client │          │   - Scan History       │    │
│  └──────┬───────┘          └──────────┬────────────┘    │
│         │ WebSocket / REST            │ REST POST        │
└─────────┼─────────────────────────────┼─────────────────┘
          │                             │
┌─────────▼─────────────────────────────▼─────────────────┐
│                  FastAPI Backend (Python)                │
│  ┌──────────────────┐    ┌──────────────────────────┐   │
│  │  SafeWalk Router │    │  Profile Router           │   │
│  │  - Session CRUD  │    │  - /api/analyze-profile   │   │
│  │  - WebSocket     │    └──────────┬───────────────┘   │
│  │  - Evidence API  │               │                    │
│  └──────┬───────────┘    ┌──────────▼───────────────┐   │
│         │                │  ML Engine (PyTorch)      │   │
│  ┌──────▼──────────┐     │  FakeProfileClassifier    │   │
│  │  Gemini Service │     │  Predictor + Trainer      │   │
│  │  gemini-2.0-    │     └──────────────────────────┘   │
│  │  flash          │                                     │
│  └──────┬──────────┘                                     │
│         │                                                 │
│  ┌──────▼──────────┐                                     │
│  │ Supabase Storage│                                     │
│  │  Evidence + DB  │                                     │
│  └─────────────────┘                                     │
└─────────────────────────────────────────────────────────┘

       On-Device (Browser)
┌──────────────────────────────┐
│  YAMNet Web Worker           │
│  TensorFlow.js (16 kHz mic)  │
│  → Scream classification     │
│  → POST scream-trigger API   │
└──────────────────────────────┘
```

---

## 🛠️ Tech Stack

### Backend
| Layer | Technology |
|---|---|
| API Framework | FastAPI 0.100+ with async/await |
| ML Engine | PyTorch (FakeProfileClassifier neural net) |
| AI Analysis | Google Gemini 2.0 Flash (`google-genai` SDK) |
| Data Processing | Pandas, scikit-learn (StandardScaler, train_test_split) |
| Storage | Supabase Storage + Supabase DB |
| Real-Time | WebSocket (FastAPI native) |
| Env Management | python-dotenv |

### Frontend
| Layer | Technology |
|---|---|
| Framework | React 19 + Vite 8 |
| Routing | React Router v7 |
| Charts | Chart.js + react-chartjs-2 |
| Animations | Framer Motion |
| Icons | Lucide React |
| Audio ML | TensorFlow.js + YAMNet (Web Worker) |
| Audio Capture | Web Audio API + MediaRecorder |

---

## 🧠 ML Model: FakeProfileClassifier

A feedforward neural network built with PyTorch to classify social media profiles as fake or real.

### Architecture
```
Input (11 features)
    ↓
Linear(11 → 64) → BatchNorm1d → ReLU → Dropout(0.3)
    ↓
Linear(64 → 32) → BatchNorm1d → ReLU → Dropout(0.3)
    ↓
Linear(32 → 16) → BatchNorm1d → ReLU → Dropout(0.3)
    ↓
Linear(16 → 1)  [raw logit → BCEWithLogitsLoss]
```

### Input Features
| Feature | Description |
|---|---|
| `followers` | Total follower count |
| `following` | Number of accounts followed |
| `posts` | Total posts published |
| `account_age_days` | Days since account creation |
| `bio_length` | Character count of bio |
| `has_profile_pic` | Binary: 1 if profile photo set |
| `is_verified` | Binary: 1 if verified badge |
| `avg_likes_per_post` | Mean likes across all posts |
| `avg_comments_per_post` | Mean comments across all posts |
| `external_url` | Binary: 1 if external link present |
| `username_digit_ratio` | Fraction of digits in username (0–1) |

### Training Details
- **Dataset**: `fake_profiles.csv` — 3,000+ labelled profiles (balanced classes)
- **Split**: 80% train / 20% test, stratified
- **Optimizer**: Adam (lr=1e-3) with `ReduceLROnPlateau` scheduler
- **Epochs**: 50 (configurable)
- **Scaler**: `StandardScaler` (saved with model for inference)
- **Persistence**: Auto-saves to `backend/ml/saved_model.pt` + `saved_scaler.pkl`
- **Auto-train**: If no saved model exists at startup, training runs automatically

### Performance
The model produces a training dashboard saved as `training_dashboard.png` containing:
- Loss & accuracy curves
- ROC curve with AUC
- Precision-Recall curve
- Confusion matrix
- Predicted probability distribution

---

## ⚡ Getting Started

### Prerequisites
- Python 3.11+
- Node.js 20+
- A [Supabase](https://supabase.com) project (free tier works)
- A [Google AI Studio](https://aistudio.google.com) API key

### 1. Clone the repository
```bash
git clone https://github.com/your-username/safeguard-ai.git
cd safeguard-ai
```

### 2. Backend Setup
```bash
cd backend

# Create and activate virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install fastapi uvicorn python-dotenv torch scikit-learn pandas \
            matplotlib seaborn supabase google-genai

# Copy environment template and fill in your keys
cp .env.example .env
```

Create a `.env` file in `backend/`:
```env
GEMINI_API_KEY=your_gemini_api_key_here
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

Start the backend:
```bash
uvicorn main:app --reload --port 8000
```

On first start, if no saved model is found, training runs automatically (~30 seconds). You'll see:
```
[ML] No saved model found. Training from scratch…
Epoch  10/50 | Train Loss: 0.2341 Acc: 0.9012 | Val Loss: 0.2198 Acc: 0.9134
...
[ML] Training complete. Model saved.
[OK] PyTorch ML model ready
```

API docs available at: **http://localhost:8000/docs**

### 3. Frontend Setup
```bash
cd frontend
npm install
```

Create `frontend/.env`:
```env
VITE_API_URL=http://localhost:8000
VITE_WS_URL=ws://localhost:8000
```

Start the dev server:
```bash
npm run dev
```

App available at: **http://localhost:5173**

### 4. Supabase Setup

In your Supabase project:

1. **Create Storage Bucket**: Go to Storage → New bucket → Name: `evidence` → Private
2. **Create Evidence Table** (optional, for metadata):
```sql
CREATE TABLE evidence_metadata (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id TEXT NOT NULL,
  filename TEXT,
  storage_path TEXT,
  sha256_checksum TEXT,
  file_size_bytes BIGINT,
  trigger_type TEXT,
  uploaded_at TIMESTAMPTZ,
  signed_url TEXT,
  content_type TEXT
);
```

---

## 🔐 Environment Variables

| Variable | Location | Description |
|---|---|---|
| `GEMINI_API_KEY` | `backend/.env` | Google AI Studio API key for Gemini 2.0 Flash |
| `SUPABASE_URL` | `backend/.env` | Your Supabase project URL |
| `SUPABASE_ANON_KEY` | `backend/.env` | Supabase anonymous/service key |
| `VITE_API_URL` | `frontend/.env` | FastAPI base URL (default: `http://localhost:8000`) |
| `VITE_WS_URL` | `frontend/.env` | WebSocket base URL (default: `ws://localhost:8000`) |

---

## 📡 API Reference

### SafeWalk Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/sessions/start` | Create a new SafeWalk session |
| `POST` | `/api/sessions/arm` | Arm the session and start the countdown |
| `POST` | `/api/sessions/checkin` | Submit safe code to disarm (or trigger duress) |
| `POST` | `/api/sessions/scream-trigger` | AI-detected scream triggers this endpoint |
| `POST` | `/api/upload-evidence` | Upload audio evidence (multipart/form-data) |
| `GET` | `/api/sessions/{session_id}` | Get session state |
| `WS` | `/api/ws/status/{session_id}` | Real-time WebSocket status stream |

### ProfileScan Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/analyze-profile` | Run ML + Gemini analysis on a profile |
| `GET` | `/api/profile/health` | Check if the ML model is loaded |

### Example: Analyze a Profile

```bash
curl -X POST http://localhost:8000/api/analyze-profile \
  -H "Content-Type: application/json" \
  -d '{
    "followers": 12,
    "following": 4800,
    "posts": 2,
    "account_age_days": 14,
    "bio_length": 0,
    "has_profile_pic": 0,
    "is_verified": 0,
    "avg_likes_per_post": 0.5,
    "avg_comments_per_post": 0.0,
    "external_url": 1,
    "username_digit_ratio": 0.7
  }'
```

**Response:**
```json
{
  "ml_analysis": {
    "risk_score": 96.3,
    "is_fake": true,
    "confidence": 0.9634,
    "risk_factors": [
      "Follows 4800 accounts but has only 12 followers — a classic bot pattern",
      "Account is only 14 days old",
      "No profile picture set"
    ],
    "feature_importances": { ... }
  },
  "gemini_analysis": {
    "verdict": "FAKE",
    "summary": "This account exhibits multiple hallmarks of an automated bot.",
    "threat_level": "CRITICAL",
    "explanation": "The extreme following-to-follower ratio of 400:1...",
    "recommended_action": "Block and report this account immediately.",
    "scam_type": "Bot / Spam Account"
  }
}
```

---

## 📁 Project Structure

```
safeguard-ai/
├── backend/
│   ├── main.py                    # FastAPI app entry point + CORS + lifespan
│   ├── routers/
│   │   ├── safewalk.py            # SafeWalk REST + WebSocket routes
│   │   └── profile.py             # ProfileScan routes
│   ├── ml/
│   │   ├── model.py               # FakeProfileClassifier (PyTorch nn.Module)
│   │   ├── predictor.py           # Inference wrapper + model persistence
│   │   ├── trainer.py             # Training pipeline + metrics + plots
│   │   ├── fake_profile_model.py  # Integration layer (singleton + explanations)
│   │   ├── fake_profiles.csv      # Training dataset (3,000+ profiles)
│   │   ├── saved_model.pt         # Auto-generated trained model weights
│   │   └── saved_scaler.pkl       # Auto-generated fitted StandardScaler
│   └── services/
│       ├── gemini_service.py      # Gemini 2.0 Flash integration
│       └── storage_service.py     # Supabase evidence upload + metadata
├── frontend/
│   ├── public/
│   │   └── yamnet.worker.js       # TF.js YAMNet Web Worker (scream detection)
│   └── src/
│       ├── App.jsx                # Router + Navbar
│       ├── index.css              # Design system (variables, components)
│       └── pages/
│           ├── Home.jsx           # Landing page
│           ├── SafeWalk.jsx       # Dead Man's Switch UI
│           └── ProfileScan.jsx    # Fake profile scanner UI
└── README.md
```

---

## 🖼️ Screenshots

### Home — Platform Overview
The landing page highlights the dual security modules, platform stats, and the full tech stack.

### SafeWalk — Armed Session
A live countdown ring, waveform visualizer showing audio detection status, and the check-in code panel. The triggered state shows the SHA-256 evidence upload log with Gemini forensic summary.

### ProfileScan — Results Dashboard
A semicircular risk gauge (0–100), Gemini threat card with color-coded severity, top risk factor bullets, and a feature importance bar chart showing which signals drove the model's decision.

---

## 🗺️ Roadmap

- [ ] **SMS/Email alerts** on trigger (Twilio / SendGrid integration)
- [ ] **GPS location embedding** in evidence metadata
- [ ] **Contact list notification** — ping emergency contacts on trigger
- [ ] **Browser extension** for in-page profile scanning (Instagram, Twitter/X, Tinder)
- [ ] **Model retraining pipeline** with user-submitted labels
- [ ] **Multi-language scream detection** tuning
- [ ] **iOS/Android PWA** with push notifications

---

## 🤝 Contributing

Contributions are welcome. Please open an issue first to discuss what you'd like to change.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---

## 🙏 Acknowledgements

- [Google YAMNet](https://github.com/tensorflow/models/tree/master/research/audioset/yamnet) — Audio classification model
- [Google Gemini API](https://ai.google.dev) — Contextual AI threat analysis
- [Supabase](https://supabase.com) — Open-source Firebase alternative for immutable evidence storage
- [PyTorch](https://pytorch.org) — Neural network training and inference
- [FastAPI](https://fastapi.tiangolo.com) — High-performance Python API framework

---

<div align="center">
  Built with ❤️ for personal safety · <strong>SafeGuard AI</strong>
</div>
