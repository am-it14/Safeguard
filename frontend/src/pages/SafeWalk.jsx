import { useState, useEffect, useRef, useCallback } from 'react';
import { Shield, Lock, Unlock, Mic, MicOff, Upload, AlertTriangle, CheckCircle, Radio } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
// Example usage: fetch(`${API_BASE_URL}/api/analyze-profile`)

// ── Timer Ring ────────────────────────────────────────────────────────────────
function TimerRing({ remaining, total, triggered, disarmed }) {
  const R = 90;
  const C = 2 * Math.PI * R;
  const pct = total > 0 ? remaining / total : 1;
  const offset = C * (1 - pct);

  let color = 'var(--teal)';
  if (pct < 0.25) color = 'var(--red)';
  else if (pct < 0.5) color = 'var(--orange)';

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div className="status-ring">
      <svg width="220" height="220" viewBox="0 0 220 220">
        <circle className="ring-track" cx="110" cy="110" r={R} />
        <circle
          className="ring-progress"
          cx="110"
          cy="110"
          r={R}
          stroke={triggered ? '#ef4444' : disarmed ? '#10b981' : color}
          strokeDasharray={C}
          strokeDashoffset={triggered ? 0 : offset}
        />
      </svg>
      <div className="ring-center">
        <div className="ring-time" style={{ color: triggered ? '#f87171' : disarmed ? '#34d399' : 'var(--text-primary)' }}>
          {triggered ? '🚨' : disarmed ? '✅' : timeStr}
        </div>
        <div className="ring-label">
          {triggered ? 'TRIGGERED' : disarmed ? 'SAFE' : remaining === total && !disarmed ? 'READY' : 'COUNTDOWN'}
        </div>
      </div>
    </div>
  );
}

// ── Waveform ────────────────────────────────────────────────────────────────
function Waveform({ active }) {
  return (
    <div className="waveform" style={{ opacity: active ? 1 : 0.3 }}>
      {Array.from({ length: 12 }).map((_, i) => (
        <div
          key={i}
          className="wave-bar"
          style={{
            animationPlayState: active ? 'running' : 'paused',
            height: active ? undefined : '4px',
          }}
        />
      ))}
    </div>
  );
}

// ── Upload Log ────────────────────────────────────────────────────────────────
function UploadLog({ uploads }) {
  if (uploads.length === 0) return null;
  return (
    <div style={{ marginTop: '1.5rem' }}>
      <div style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.75rem', color: 'var(--text-secondary)' }}>
        📁 Evidence Uploads ({uploads.length})
      </div>
      {uploads.map((u, i) => (
        <div className="upload-item animate-in" key={i}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ fontWeight: 500, fontSize: '0.875rem' }}>{u.trigger_type?.replace('_', ' ')}</div>
            <span className="badge badge-green">Secured</span>
          </div>
          <div className="upload-meta">
            <span>🔐 SHA-256: {u.sha256_checksum?.slice(0, 16)}…</span>
            <span>📦 {Math.round(u.file_size_bytes / 1024)}KB</span>
            <span>🕐 {new Date(u.uploaded_at).toLocaleTimeString()}</span>
          </div>
          {u.signed_url && (
            <a
              href={u.signed_url}
              target="_blank"
              rel="noreferrer"
              style={{ fontSize: '0.8rem', color: 'var(--accent-cyan)', marginTop: '0.5rem', display: 'block' }}
            >
              🔗 View secured evidence →
            </a>
          )}
          {u.ai_summary && (
            <div className="gemini-card" style={{ marginTop: '0.75rem' }}>
              <div className="gemini-header">
                <div className="gemini-icon">✨</div>
                <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--teal)' }}>Gemini Evidence Summary</span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {u.ai_summary.summary}
              </p>
              {u.ai_summary.recommended_next_steps && (
                <ul style={{ marginTop: '0.5rem', paddingLeft: '1rem' }}>
                  {u.ai_summary.recommended_next_steps.map((s, idx) => (
                    <li key={idx} style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>{s}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ── Main SafeWalk Page ────────────────────────────────────────────────────────
export default function SafeWalk() {
  const [phase, setPhase] = useState('setup'); // setup | armed | triggered | disarmed
  const [timerMinutes, setTimerMinutes] = useState(5);
  const [safeCode, setSafeCode] = useState('');
  const [checkInCode, setCheckInCode] = useState('');
  const [sessionId, setSessionId] = useState(null);
  const [remaining, setRemaining] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [triggerReason, setTriggerReason] = useState('');
  const [uploads, setUploads] = useState([]);
  const [micActive, setMicActive] = useState(false);
  const [yamnetReady, setYamnetReady] = useState(false);
  const [screamDetected, setScreamDetected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const wsRef = useRef(null);
  const workerRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const audioCtxRef = useRef(null);
  const workletRef = useRef(null);
  const streamRef = useRef(null);

  // ── YAMNet Worker ─────────────────────────────────────────────────────────
  useEffect(() => {
    const worker = new Worker('/yamnet.worker.js');
    workerRef.current = worker;
    worker.postMessage({ type: 'init' });
    worker.onmessage = (e) => {
      if (e.data.type === 'ready') setYamnetReady(true);
      if (e.data.type === 'scream') handleScreamDetected(e.data.confidence, e.data.label);
    };
    return () => worker.terminate();
  }, []);

  // ── Microphone + Audio Feed to Worker ────────────────────────────────────
  const startMic = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setMicActive(true);

      // MediaRecorder for evidence capture
      const mr = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.start(1000);

      // AudioContext → feed to YAMNet worker
      const ctx = new AudioContext({ sampleRate: 16000 });
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(16384, 1, 1);
      processor.onaudioprocess = (ev) => {
        const buffer = ev.inputBuffer.getChannelData(0);
        if (workerRef.current) {
          workerRef.current.postMessage({ type: 'audioData', buffer: buffer.buffer }, [buffer.buffer.slice(0)]);
        }
      };
      src.connect(processor);
      processor.connect(ctx.destination);
      workletRef.current = processor;
    } catch (err) {
      setError('Microphone permission denied. Grant access for audio detection.');
    }
  }, []);

  const stopMic = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    mediaRecorderRef.current?.stop();
    audioCtxRef.current?.close();
    setMicActive(false);
  }, []);

  // ── WebSocket ─────────────────────────────────────────────────────────────
  const WS_BASE_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8000";
  const connectWS = useCallback((sid) => {
    const ws = new WebSocket(`${WS_BASE_URL}/api/ws/status/${sid}`);
    wsRef.current = ws;
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === 'tick') {
        setRemaining(msg.remaining);
      } else if (msg.type === 'triggered') {
        setPhase('triggered');
        setTriggerReason(msg.reason || msg.message);
        uploadEvidence(sid, msg.reason || 'TIMER_EXPIRED');
      } else if (msg.type === 'disarmed') {
        setPhase('disarmed');
        stopMic();
      } else if (msg.type === 'evidence_uploaded') {
        setUploads((prev) => [...prev, msg.upload]);
      }
    };
  }, [stopMic]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleScreamDetected = useCallback(async (confidence, label) => {
    if (phase !== 'armed') return;
    setScreamDetected(true);
    try {
      await fetch(`${API}/api/sessions/scream-trigger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId, confidence }),
      });
    } catch (_) {}
  }, [phase, sessionId]);

  const uploadEvidence = async (sid, trigger) => {
    if (!mediaRecorderRef.current) return;
    mediaRecorderRef.current.stop();
    await new Promise((r) => setTimeout(r, 600));
    const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
    if (blob.size === 0) return;

    const fd = new FormData();
    fd.append('session_id', sid);
    fd.append('trigger_type', trigger);
    fd.append('file', blob, 'evidence.webm');

    try {
      const res = await fetch(`${API}/api/upload-evidence`, { method: 'POST', body: fd });
      const data = await res.json();
      setUploads((prev) => [...prev, data]);
    } catch (_) {}
  };

  const handleStart = async () => {
    if (!safeCode.trim()) { setError('Enter a safe code first'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API}/api/sessions/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timer_minutes: timerMinutes, safe_code: safeCode }),
      });
      const data = await res.json();
      setSessionId(data.session_id);
      setTotalSeconds(data.total_seconds);
      setRemaining(data.total_seconds);
      connectWS(data.session_id);
      await startMic();

      // Arm the session
      await fetch(`${API}/api/sessions/arm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: data.session_id }),
      });
      setPhase('armed');
    } catch (err) {
      setError('Cannot connect to backend. Is FastAPI running on port 8000?');
    }
    setLoading(false);
  };

  const handleCheckIn = async () => {
    if (!checkInCode.trim()) { setError('Enter your safe code'); return; }
    setError('');
    try {
      const res = await fetch(`${API}/api/sessions/checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId, safe_code: checkInCode }),
      });
      const data = await res.json();
      if (data.triggered) {
        setPhase('triggered');
        setTriggerReason('WRONG_CODE');
      }
    } catch (err) {
      setError('Check-in failed');
    }
    setCheckInCode('');
  };

  const reset = () => {
    wsRef.current?.close();
    stopMic();
    setPhase('setup');
    setSessionId(null);
    setUploads([]);
    setScreamDetected(false);
    chunksRef.current = [];
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
          <div style={{ width: 3, height: 26, background: 'var(--grad-teal)', borderRadius: 2 }} />
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.5px' }}>SafeWalk</h1>
        </div>
        <p className="section-subtitle" style={{ marginBottom: 0, paddingLeft: '0.9rem' }}>
          Arm a Dead Man's Switch before entering a risky situation. Miss check-in
          &rarr; evidence auto-uploads to tamper-proof cloud storage.
        </p>
      </div>

      <div className="grid-2">
        {/* LEFT — controls */}
        <div>
          {/* Setup */}
          {phase === 'setup' && (
            <div className="card animate-in">
              <h3 style={{ fontWeight: 700, marginBottom: '1.25rem' }}>Configure Session</h3>

              <div className="input-group" style={{ marginBottom: '1rem' }}>
                <label className="input-label">Timer Duration</label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {[2, 5, 10, 15, 30].map((m) => (
                    <button
                      key={m}
                      className={`btn ${timerMinutes === m ? 'btn-primary' : 'btn-ghost'}`}
                      style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}
                      onClick={() => setTimerMinutes(m)}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>

              <div className="input-group" style={{ marginBottom: '1.5rem' }}>
                <label className="input-label">Safe Code (to disarm)</label>
                <input
                  className="input"
                  type="password"
                  placeholder="Choose a secret code..."
                  value={safeCode}
                  onChange={(e) => setSafeCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleStart()}
                />
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  ⚠️ Entering a WRONG code triggers duress mode
                </div>
              </div>

              {error && (
                <div style={{ color: '#f87171', fontSize: '0.85rem', marginBottom: '1rem' }}>
                  {error}
                </div>
              )}

              <button className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={handleStart} disabled={loading}>
                {loading ? <><div className="spinner" /> Arming...</> : <><Shield size={18} /> Arm SafeWalk</>}
              </button>
            </div>
          )}

          {/* Armed */}
          {phase === 'armed' && (
            <div className="card animate-in" style={{ borderColor: 'rgba(15,244,198,0.3)', background: 'rgba(15,244,198,0.03)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <h3 style={{ fontWeight: 700 }}>Session Armed</h3>
                <span className="badge badge-teal" style={{ animation: 'blink 2s infinite' }}>
                  ● LIVE
                </span>
              </div>

              <div className="input-group" style={{ marginBottom: '1rem' }}>
                <label className="input-label">Check-in Code</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input
                    className="input"
                    type="password"
                    placeholder="Enter your safe code..."
                    value={checkInCode}
                    onChange={(e) => setCheckInCode(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleCheckIn()}
                  />
                  <button className="btn btn-success" onClick={handleCheckIn}>
                    <Unlock size={15} /> Safe
                  </button>
                </div>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                  Audio Detection
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <Waveform active={micActive} />
                  <div>
                    <div style={{ fontSize: '0.8rem' }}>
                      {micActive ? <span style={{ color: 'var(--teal)' }}>● Listening</span> : <span style={{ color: 'var(--text-muted)' }}>Mic off</span>}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      YAMNet: {yamnetReady ? <span style={{ color: 'var(--teal)' }}>Ready</span> : <span style={{ color: 'var(--yellow)' }}>Loading...</span>}
                    </div>
                  </div>
                </div>
              </div>

              {screamDetected && (
                <div className="alert-triggered" style={{ marginBottom: '1rem' }}>
                  <div style={{ fontWeight: 600, color: '#f87171' }}>🚨 Scream detected! Triggering...</div>
                </div>
              )}

              <button className="btn btn-ghost" style={{ width: '100%', fontSize: '0.8rem' }} onClick={reset}>
                Cancel Session
              </button>
            </div>
          )}

          {/* Triggered */}
          {phase === 'triggered' && (
            <div className="card animate-in alert-triggered">
              <AlertTriangle size={28} color="#ef4444" style={{ marginBottom: '0.75rem' }} />
              <h3 style={{ fontWeight: 700, color: '#f87171', marginBottom: '0.5rem' }}>🚨 Trigger Activated</h3>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                {triggerReason === 'WRONG_CODE'
                  ? 'Duress code detected — distress signal sent'
                  : triggerReason === 'SCREAM_DETECTED'
                  ? 'Distress sound detected by AI'
                  : 'Check-in timer expired'}
              </p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Evidence is being uploaded to secure immutable storage...
              </p>
              <button className="btn btn-ghost" style={{ marginTop: '1.25rem', width: '100%' }} onClick={reset}>
                Start New Session
              </button>
            </div>
          )}

          {/* Disarmed */}
          {phase === 'disarmed' && (
            <div className="card animate-in" style={{ borderColor: 'rgba(16,185,129,0.4)', textAlign: 'center' }}>
              <CheckCircle size={40} color="#34d399" style={{ margin: '0 auto 1rem' }} />
              <h3 style={{ fontWeight: 700, marginBottom: '0.5rem' }}>You're Safe ✅</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
                Session disarmed successfully. No evidence was uploaded.
              </p>
              <button className="btn btn-primary" onClick={reset}>New Session</button>
            </div>
          )}

          {/* Upload log */}
          <UploadLog uploads={uploads} />
        </div>

        {/* RIGHT — Timer Ring + Info */}
        <div>
          <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
            <TimerRing
              remaining={remaining}
              total={totalSeconds || timerMinutes * 60}
              triggered={phase === 'triggered'}
              disarmed={phase === 'disarmed'}
            />
            <div style={{ marginTop: '1.5rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              {phase === 'setup' && 'Configure and arm to start'}
              {phase === 'armed' && 'Timer running — check in before it expires'}
              {phase === 'triggered' && 'Evidence collection in progress'}
              {phase === 'disarmed' && 'Session complete — you were safe'}
            </div>
          </div>

          <div className="card" style={{ marginTop: '1rem' }}>
            <h4 style={{ fontWeight: 600, marginBottom: '1rem', fontSize: '0.9375rem' }}>How It Works</h4>
            {[
              { icon: '1', text: 'Set timer + secret safe code' },
              { icon: '2', text: 'App records audio & AI listens for screams' },
              { icon: '3', text: 'Check in with your code to disarm' },
              { icon: '4', text: 'Miss check-in? Evidence auto-uploads to cloud' },
              { icon: '⚠️', text: 'Wrong code = duress signal triggered instantly' },
            ].map((s) => (
              <div key={s.icon} style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <div style={{
                  width: 24, height: 24, borderRadius: '50%', background: 'var(--bg-secondary)',
                  border: '1px solid var(--border)', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', fontSize: '0.75rem', flexShrink: 0, marginTop: 2,
                }}>
                  {s.icon}
                </div>
                <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {s.text}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
