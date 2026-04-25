import { useState } from 'react';
import { Scan, AlertTriangle, CheckCircle, Brain, TrendingUp } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
// Example usage: fetch(`${API_BASE_URL}/api/analyze-profile`)

const THREAT_COLORS = {
  CRITICAL: { bg: 'rgba(220,38,38,0.08)',   border: '#dc2626', text: '#dc2626' },
  HIGH:     { bg: 'rgba(234,88,12,0.08)',   border: '#ea580c', text: '#ea580c' },
  MEDIUM:   { bg: 'rgba(217,119,6,0.08)',   border: '#d97706', text: '#d97706' },
  LOW:      { bg: 'rgba(5,150,105,0.08)',   border: '#059669', text: '#059669' },
};

const PRESET_PROFILES = {
  'Bot Account': {
    followers: 12, following: 4800, posts: 2, account_age_days: 14,
    bio_length: 0, has_profile_pic: 0, is_verified: 0,
    avg_likes_per_post: 0.5, avg_comments_per_post: 0, external_url: 1,
    username_digit_ratio: 0.7,
  },
  'Romance Scammer': {
    followers: 45, following: 2200, posts: 8, account_age_days: 30,
    bio_length: 18, has_profile_pic: 1, is_verified: 0,
    avg_likes_per_post: 3, avg_comments_per_post: 0.2, external_url: 1,
    username_digit_ratio: 0.4,
  },
  'Legit Creator': {
    followers: 12500, following: 850, posts: 420, account_age_days: 1200,
    bio_length: 120, has_profile_pic: 1, is_verified: 0,
    avg_likes_per_post: 340, avg_comments_per_post: 28, external_url: 1,
    username_digit_ratio: 0.05,
  },
};

const FIELDS = [
  { key: 'followers', label: 'Followers', type: 'number', min: 0 },
  { key: 'following', label: 'Following', type: 'number', min: 0 },
  { key: 'posts', label: 'Total Posts', type: 'number', min: 0 },
  { key: 'account_age_days', label: 'Account Age (days)', type: 'number', min: 0 },
  { key: 'bio_length', label: 'Bio Length (chars)', type: 'number', min: 0 },
  { key: 'has_profile_pic', label: 'Has Profile Picture', type: 'toggle' },
  { key: 'is_verified', label: 'Verified Account', type: 'toggle' },
  { key: 'avg_likes_per_post', label: 'Avg Likes/Post', type: 'number', min: 0, step: '0.1' },
  { key: 'avg_comments_per_post', label: 'Avg Comments/Post', type: 'number', min: 0, step: '0.1' },
  { key: 'external_url', label: 'Has External URL', type: 'toggle' },
  { key: 'username_digit_ratio', label: 'Username Digit Ratio (0–1)', type: 'number', min: 0, max: 1, step: '0.01' },
];

const DEFAULT_FORM = {
  followers: 150, following: 1200, posts: 5, account_age_days: 21,
  bio_length: 8, has_profile_pic: 0, is_verified: 0,
  avg_likes_per_post: 1.2, avg_comments_per_post: 0.1,
  external_url: 1, username_digit_ratio: 0.5,
};

// ── Risk Semicircle Gauge ────────────────────────────────────────────────────
function RiskGauge({ score }) {
  const pct = score / 100;
  // Semi-circle (180deg arc)
  const R = 100;
  const startAngle = Math.PI;
  const endAngle = 0;
  const angle = Math.PI - pct * Math.PI;

  const x = 130 + R * Math.cos(angle);
  const y = 115 - R * Math.sin(angle);

  const color = score >= 75 ? '#dc2626' : score >= 50 ? '#ea580c' : score >= 30 ? '#d97706' : '#059669';

  // Arc path
  const arcEnd = { x: 130 + R * Math.cos(0), y: 115 };
  const arcStart = { x: 130 + R * Math.cos(Math.PI), y: 115 };

  const sweepX = 130 + R * Math.cos(angle);
  const sweepY = 115 - R * Math.sin(angle);
  const largeArc = pct > 0.5 ? 1 : 0;

  return (
    <div style={{ textAlign: 'center' }}>
      <svg width="260" height="140" viewBox="0 0 260 140">
        {/* Background track */}
        <path
          d={`M 30 115 A 100 100 0 0 1 230 115`}
          fill="none" stroke="var(--bg-secondary)" strokeWidth="18" strokeLinecap="round"
        />
        {/* Colored progress */}
        {score > 0 && (
          <path
            d={`M 30 115 A 100 100 0 ${largeArc} 1 ${sweepX} ${sweepY}`}
            fill="none" stroke={color} strokeWidth="18" strokeLinecap="round"
            style={{ transition: 'all 0.8s cubic-bezier(0.4,0,0.2,1)' }}
          />
        )}
        {/* Needle dot */}
        {score > 0 && (
          <circle cx={x} cy={y} r="8" fill={color} style={{ transition: 'all 0.8s ease' }} />
        )}
        {/* Labels */}
        <text x="22" y="132" fill="#6b7280" fontSize="11">SAFE</text>
        <text x="215" y="132" fill="#6b7280" fontSize="11">FAKE</text>
      </svg>
      <div style={{ marginTop: '-1.5rem' }}>
        <div className="gauge-score-num" style={{ color, transition: 'color 0.5s' }}>
          {score}
        </div>
        <div className="gauge-score-label">Risk Score</div>
      </div>
    </div>
  );
}

// ── Feature Importance Chart ────────────────────────────────────────────────
function FeatureImportance({ importances }) {
  const sorted = Object.entries(importances)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const maxVal = sorted[0]?.[1] || 1;

  const labels = {
    follower_following_ratio: 'Follower/Following Ratio',
    post_frequency: 'Post Frequency',
    engagement_rate: 'Engagement Rate',
    account_age_days: 'Account Age',
    bio_length: 'Bio Length',
    has_profile_pic: 'Profile Picture',
    username_digit_ratio: 'Username Digits',
    avg_likes_per_post: 'Avg Likes/Post',
    avg_comments_per_post: 'Avg Comments/Post',
    followers: 'Followers',
    following: 'Following',
    posts: 'Posts',
    is_verified: 'Verified',
    external_url: 'External URL',
  };

  return (
    <div>
      {sorted.map(([feat, val]) => (
        <div className="feature-bar-row" key={feat}>
          <div className="feature-bar-label">{labels[feat] || feat}</div>
          <div className="feature-bar-track">
            <div
              className="feature-bar-fill"
              style={{ width: `${(val / maxVal) * 100}%` }}
            />
          </div>
          <div className="feature-bar-value">{(val * 100).toFixed(1)}%</div>
        </div>
      ))}
    </div>
  );
}

// ── Scan History ──────────────────────────────────────────────────────────
function ScanHistory({ history }) {
  if (!history.length) return null;
  return (
    <div className="card" style={{ marginTop: '1.5rem' }}>
      <h4 style={{ fontWeight: 600, marginBottom: '1rem', fontSize: '0.9375rem' }}>Scan History</h4>
      <table className="scan-table">
        <thead>
          <tr>
            <th>Time</th>
            <th>Followers</th>
            <th>Risk</th>
            <th>Verdict</th>
            <th>Scam Type</th>
          </tr>
        </thead>
        <tbody>
          {history.slice().reverse().map((h, i) => (
            <tr key={i}>
              <td>{h.time}</td>
              <td>{h.profile.followers?.toLocaleString()}</td>
              <td>
                <span style={{
                  fontWeight: 700,
                  color: h.risk >= 75 ? '#dc2626' : h.risk >= 50 ? '#ea580c' : '#d97706',
                }}>
                  {h.risk}
                </span>
              </td>
              <td>
                <span className={`badge ${h.is_fake ? 'badge-red' : 'badge-green'}`}>
                  {h.verdict}
                </span>
              </td>
              <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {h.scam_type || '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Main ProfileScan Page ─────────────────────────────────────────────────
export default function ProfileScan() {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const payload = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? parseFloat(v) || 0 : v])
      );
      const res = await fetch(`${API}/api/analyze-profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setResult(data);
      setHistory((prev) => [...prev, {
        time: new Date().toLocaleTimeString(),
        profile: payload,
        risk: data.ml_analysis.risk_score,
        is_fake: data.ml_analysis.is_fake,
        verdict: data.gemini_analysis?.verdict || (data.ml_analysis.is_fake ? 'FAKE' : 'REAL'),
        scam_type: data.gemini_analysis?.scam_type,
      }]);
    } catch (err) {
      setError('Cannot connect to backend. Is FastAPI running on port 8000?');
    }
    setLoading(false);
  };

  const loadPreset = (name) => {
    setForm({ ...PRESET_PROFILES[name] });
    setResult(null);
  };

  const ml = result?.ml_analysis;
  const gem = result?.gemini_analysis;
  const threatColors = THREAT_COLORS[gem?.threat_level] || THREAT_COLORS.MEDIUM;

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
          <div style={{ width: 3, height: 26, background: 'var(--grad-orange)', borderRadius: 2 }} />
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.5px' }}>ProfileScan</h1>
        </div>
        <p className="section-subtitle" style={{ marginBottom: 0, paddingLeft: '0.9rem' }}>
          Enter a social media profile's public statistics. Our ML model + Gemini AI will
          analyze for fake account patterns in under 2 seconds.
        </p>
      </div>

      {/* Presets */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Quick test:</span>
        {Object.keys(PRESET_PROFILES).map((name) => (
          <button key={name} className="btn btn-ghost" style={{ padding: '0.375rem 0.875rem', fontSize: '0.8125rem' }} onClick={() => loadPreset(name)}>
            {name}
          </button>
        ))}
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Form */}
        <div className="card">
          <h3 style={{ fontWeight: 700, marginBottom: '1.25rem' }}>Profile Details</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem' }}>
            {FIELDS.map((f) => (
              <div className="input-group" key={f.key}>
                <label className="input-label">{f.label}</label>
                {f.type === 'toggle' ? (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {[0, 1].map((v) => (
                      <button
                        key={v}
                        className={`btn ${form[f.key] === v ? 'btn-primary' : 'btn-ghost'}`}
                        style={{ flex: 1, padding: '0.5rem', fontSize: '0.8rem' }}
                        onClick={() => setForm((p) => ({ ...p, [f.key]: v }))}
                      >
                        {v === 1 ? 'Yes' : 'No'}
                      </button>
                    ))}
                  </div>
                ) : (
                  <input
                    className="input"
                    type="number"
                    min={f.min}
                    max={f.max}
                    step={f.step || 1}
                    value={form[f.key]}
                    onChange={(e) => setForm((p) => ({ ...p, [f.key]: e.target.value }))}
                  />
                )}
              </div>
            ))}
          </div>

          {error && <div style={{ color: '#f87171', fontSize: '0.85rem', marginTop: '1rem' }}>{error}</div>}

          <button
            className="btn btn-primary btn-lg"
            style={{ width: '100%', marginTop: '1.5rem' }}
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? <><div className="spinner" /> Analyzing...</> : <><Scan size={18} /> Scan Profile</>}
          </button>
        </div>

        {/* Results */}
        <div>
          {!result && !loading && (
            <div className="card" style={{ textAlign: 'center', padding: '3rem 2rem', color: 'var(--text-muted)' }}>
              <Scan size={48} style={{ margin: '0 auto 1rem', opacity: 0.3 }} />
              <div>Fill in the profile details and click Scan Profile</div>
            </div>
          )}
          {loading && (
            <div className="card" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
              <div className="spinner" style={{ width: 36, height: 36, borderWidth: 3, margin: '0 auto 1rem' }} />
              <div style={{ color: 'var(--text-secondary)' }}>Running ML model + Gemini analysis...</div>
            </div>
          )}

          {result && (
            <div className="animate-in">
              {/* Gauge */}
              <div className="card" style={{
                borderColor: ml.is_fake ? 'rgba(220,38,38,0.35)' : 'rgba(5,150,105,0.3)',
                marginBottom: '1rem',
              }}>
                <RiskGauge score={ml.risk_score} />
                <div style={{ textAlign: 'center', marginTop: '0.75rem' }}>
                  <span className={`badge ${ml.is_fake ? 'badge-red' : 'badge-green'}`} style={{ fontSize: '0.875rem', padding: '0.375rem 1rem' }}>
                    {ml.is_fake ? '⚠️ Likely Fake' : '✅ Likely Real'} — {ml.confidence * 100 > 50 ? (ml.confidence * 100).toFixed(1) : (100 - ml.confidence * 100).toFixed(1)}% confidence
                  </span>
                </div>
              </div>

              {/* Gemini Card */}
              {gem && !gem.error && (
                <div className="gemini-card" style={{ marginBottom: '1rem', background: threatColors.bg, borderColor: threatColors.border }}>
                  <div className="gemini-header">
                    <div className="gemini-icon">✨</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9375rem', color: threatColors.text }}>
                        {gem.verdict} — {gem.threat_level}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Threat Level: {gem.threat_level}
                        {gem.scam_type ? ` · ${gem.scam_type}` : ''}
                      </div>
                    </div>
                  </div>
                  <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '0.75rem' }}>
                    {gem.explanation}
                  </p>
                  <div style={{
                    background: 'rgba(0,0,0,0.2)',
                    borderRadius: '8px',
                    padding: '0.75rem 1rem',
                    fontSize: '0.875rem',
                    color: 'var(--text-primary)',
                  }}>
                    <strong>Recommended Action:</strong> {gem.recommended_action}
                  </div>
                </div>
              )}

              {/* Risk factors */}
              {ml.risk_factors?.length > 0 && (
                <div className="card" style={{ marginBottom: '1rem' }}>
                  <h4 style={{ fontWeight: 600, marginBottom: '0.875rem', fontSize: '0.9rem' }}>
                    🎯 Top Risk Indicators
                  </h4>
                  {ml.risk_factors.map((f, i) => (
                    <div key={i} style={{
                      display: 'flex', gap: '0.75rem', alignItems: 'flex-start',
                      marginBottom: '0.625rem', fontSize: '0.875rem', color: 'var(--text-secondary)',
                    }}>
                      <span style={{ color: ml.is_fake ? '#dc2626' : '#d97706', flexShrink: 0 }}>▸</span>
                      {f}
                    </div>
                  ))}
                </div>
              )}

              {/* Feature importances */}
              {ml.feature_importances && (
                <div className="card">
                  <h4 style={{ fontWeight: 600, marginBottom: '1rem', fontSize: '0.9rem' }}>
                    <TrendingUp size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                    Model Feature Importance
                  </h4>
                  <FeatureImportance importances={ml.feature_importances} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ScanHistory history={history} />
    </div>
  );
}
