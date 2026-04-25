import { useNavigate } from 'react-router-dom';
import { Shield, Scan, Zap, Lock, Brain, Radio } from 'lucide-react';

const features = [
  { icon: <Shield size={20} />, cls: 'feat-icon-teal',   title: "Dead Man's Switch",   desc: "Arm a countdown timer. Miss check-in → evidence auto-uploads to immutable cloud." },
  { icon: <Radio size={20} />,  cls: 'feat-icon-orange', title: 'Scream Detection',     desc: 'YAMNet AI listens on-device. Distress sounds trigger recording in under 1 second.' },
  { icon: <Scan size={20} />,   cls: 'feat-icon-magenta',title: 'Fake Profile Scanner', desc: 'Neural Network ML (94%+ accuracy) detects bot/scam accounts from 11 signals.' },
  { icon: <Brain size={20} />,  cls: 'feat-icon-yellow', title: 'Gemini AI Analysis',   desc: 'Gemini 2.0 Flash explains threats in plain language and recommends next actions.' },
  { icon: <Lock size={20} />,   cls: 'feat-icon-green',  title: 'Immutable Evidence',   desc: 'SHA-256 checksummed uploads to Supabase Storage — tamper-proof signed URLs.' },
  { icon: <Zap size={20} />,    cls: 'feat-icon-teal',   title: 'Real-Time Sync',       desc: 'WebSocket-powered live countdown and instant trigger broadcast, zero delay.' },
];

const stats = [
  { num: '< 1s',  label: 'Scream detection latency', cls: 'stat-card-teal' },
  { num: '94%+',  label: 'Fake profile accuracy',    cls: 'stat-card-orange' },
  { num: '24h',   label: 'Immutable evidence storage',cls: 'stat-card-magenta' },
];

const stack = ['FastAPI', 'React + Vite', 'Gemini 2.0 Flash', 'PyTorch Neural Net', 'YAMNet', 'Supabase Storage', 'WebSockets', 'Web Audio API', 'SHA-256'];

export default function Home() {
  const navigate = useNavigate();

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>

      {/* ── Hero ── */}
      <div style={{ textAlign: 'center', padding: '3.5rem 0 2.5rem', position: 'relative' }}>

        {/* pill badge */}
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
          background: 'rgba(26,86,219,0.08)', border: '1px solid rgba(26,86,219,0.2)',
          borderRadius: '999px', padding: '0.35rem 1rem', fontSize: '0.8rem',
          color: 'var(--blue)', marginBottom: '1.75rem', fontWeight: 600,
          letterSpacing: '0.04em', textTransform: 'uppercase',
        }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--blue)', display: 'inline-block', animation: 'glow-pulse 1.5s infinite' }} />
          Personal Security Intelligence Ecosystem
        </div>

        <h1 style={{
          fontSize: 'clamp(2.2rem, 5.5vw, 3.75rem)',
          fontWeight: 800,
          letterSpacing: '-2px',
          lineHeight: 1.1,
          marginBottom: '1.25rem',
          color: 'var(--text-primary)',
        }}>
          Intelligent Personal
          <br />
          <span style={{
            background: 'var(--grad-teal)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
          }}>
            Security for Every Step
          </span>
        </h1>

        <p style={{
          fontSize: '1.0625rem', color: 'var(--text-muted)', maxWidth: 560,
          margin: '0 auto 2.75rem', lineHeight: 1.75,
        }}>
          Your personal protection ecosystem powered by advanced AI,
          providing automated evidence capture and real-time threat detection.
        </p>

        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className="btn btn-primary btn-lg" onClick={() => navigate('/safewalk')}>
            <Shield size={18} /> Start SafeWalk
          </button>
          <button className="btn btn-ghost btn-lg" onClick={() => navigate('/profilescan')}>
            <Scan size={18} /> Scan Profile
          </button>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid-3" style={{ marginBottom: '3.5rem' }}>
        {stats.map((s) => (
          <div className={`card ${s.cls}`} key={s.label} style={{ textAlign: 'center', padding: '1.75rem 1.5rem' }}>
            <div style={{
              fontSize: '2.25rem', fontWeight: 800, letterSpacing: '-1px',
              color: 'var(--blue)',
            }}>
              {s.num}
            </div>
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: '0.375rem', fontWeight: 500 }}>
              {s.label}
            </div>
          </div>
        ))}
      </div>

      {/* ── Features ── */}
      <div style={{ marginBottom: '3.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
          <div style={{ width: 3, height: 22, background: 'var(--grad-teal)', borderRadius: 2 }} />
          <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--text-primary)' }}>Platform Features</h2>
        </div>
        <div className="grid-2">
          {features.map((f) => (
            <div className="card" key={f.title} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
              <div className={`feat-icon ${f.cls}`}>{f.icon}</div>
              <div>
                <div style={{ fontWeight: 700, marginBottom: '0.25rem', fontSize: '0.9375rem', color: 'var(--text-primary)' }}>{f.title}</div>
                <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.65 }}>{f.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Tech stack ── */}
      <div className="card" style={{
        background: 'linear-gradient(135deg, rgba(26,86,219,0.04), rgba(124,58,237,0.04))',
        borderColor: 'rgba(26,86,219,0.15)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
          <div style={{ width: 3, height: 18, background: 'var(--grad-teal)', borderRadius: 2 }} />
          <h3 style={{ fontSize: '0.9rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--text-primary)' }}>
            Tech Stack
          </h3>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {stack.map((t, i) => (
            <span
              key={t}
              className={i % 3 === 0 ? 'badge badge-blue' : i % 3 === 1 ? 'badge badge-purple' : 'badge badge-teal'}
            >
              {t}
            </span>
          ))}
        </div>
      </div>

    </div>
  );
}
