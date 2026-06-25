import React, { useEffect, useState } from 'react';
import type { User, View } from './App';
import { api } from '../services/api';

interface Props {
  token: string | null;
  user: User | null;
  setUser: (u: User | null) => void;
  setToken: (t: string | null) => void;
  setView: (v: View) => void;
}

export const Profile: React.FC<Props> = ({ token, user, setUser, setToken, setView }) => {
  const [name, setName] = useState('');
  const [college, setCollege] = useState('');
  const [branch, setBranch] = useState('');
  const [gradYear, setGradYear] = useState<number | ''>('');
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const data = await api.get<User>('/profile', token);
        setName(data.name || '');
        setCollege((data.college as string) || '');
        setBranch((data.branch as string) || '');
        setGradYear(data.grad_year || '');
        setUser({ ...(user || data), ...data });
      } catch {}
    })();
    (async () => {
      try { const s = await api.get<any>('/stats', token); setStats(s); } catch {}
    })();
  }, [token]);

  if (!token || !user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#060812' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#94A3B8', marginBottom: 16 }}>Session expired.</p>
          <button className="btn-primary" onClick={() => setView('landing')}>Back to Login</button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setLoading(true);
    try {
      const updated = await api.post<User>('/profile', { name, college, branch, gradYear: gradYear || null }, token);
      setUser({ ...(user || updated), ...updated });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {}
    finally { setLoading(false); }
  };

  const initials = (name || user.email)[0].toUpperCase();
  const displayName = name || user.email.split('@')[0];

  return (
    <div style={{ minHeight: '100vh', background: '#060812', fontFamily: "'DM Sans', sans-serif" }}>
      <header style={{ position: 'sticky', top: 0, zIndex: 50, borderBottom: '1px solid rgba(255,255,255,0.05)', backdropFilter: 'blur(20px)', background: 'rgba(6,8,18,0.85)' }}>
        <div style={{ maxWidth: 800, margin: '0 auto', padding: '0 24px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button className="btn-ghost" onClick={() => setView('dashboard')} style={{ fontSize: 12 }}>← Dashboard</button>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 15, color: 'white' }}>Profile</div>
          </div>
          <button className="btn-ghost" onClick={() => { setToken(null); setUser(null); setView('landing'); }} style={{ fontSize: 12 }}>🚪 Log Out</button>
        </div>
      </header>

      <main style={{ maxWidth: 800, margin: '0 auto', padding: '32px 24px', display: 'grid', gridTemplateColumns: '1fr 300px', gap: 24 }}>
        {/* Left: form */}
        <div>
          {/* Avatar header */}
          <div style={{ background: '#0d1120', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: '24px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 18 }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg, #3B82F6, #8B5CF6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 24, color: 'white', flexShrink: 0 }}>
              {initials}
            </div>
            <div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 18, color: 'white' }}>{displayName}</div>
              <div style={{ fontSize: 12, color: '#64748B', marginTop: 3 }}>{user.email}</div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <span style={{ fontSize: 11, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 20, padding: '2px 10px', color: '#FCD34D' }}>🪙 {user.credits} coins</span>
                {stats?.completed > 0 && (
                  <span style={{ fontSize: 11, background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 20, padding: '2px 10px', color: '#6EE7B7' }}>✅ {stats.completed} interviews</span>
                )}
              </div>
            </div>
          </div>

          {/* Form */}
          <div style={{ background: '#0d1120', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: '24px' }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 15, color: 'white', marginBottom: 20 }}>Edit Your Profile</div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {[
                { label: 'Full Name', val: name, set: setName, placeholder: 'Your name', type: 'text' },
                { label: 'College / University', val: college, set: setCollege, placeholder: 'JNTU, VIT, IIT…', type: 'text' },
                { label: 'Branch / Department', val: branch, set: setBranch, placeholder: 'CSE, ECE, IT…', type: 'text' },
              ].map(f => (
                <div key={f.label}>
                  <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6, fontWeight: 500 }}>{f.label}</label>
                  <input className="inp" type={f.type} value={f.val} onChange={e => f.set(e.target.value)} placeholder={f.placeholder} />
                </div>
              ))}
              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6, fontWeight: 500 }}>Graduation Year</label>
                <input className="inp" type="number" min="2020" max="2030" value={gradYear} onChange={e => setGradYear(e.target.value ? Number(e.target.value) : '')} placeholder="2025" />
              </div>
              <button type="submit" className="btn-primary" disabled={loading} style={{ padding: '12px', fontSize: 14, marginTop: 4 }}>
                {loading ? '⏳ Saving…' : saved ? '✅ Saved!' : '💾 Save Profile'}
              </button>
            </form>
          </div>
        </div>

        {/* Right: stats */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ background: '#0d1120', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: '20px' }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 600, fontSize: 14, color: 'white', marginBottom: 16 }}>Performance Summary</div>
            {stats ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {[
                  { label: 'Total Attempts', value: stats.total, color: '#3B82F6' },
                  { label: 'Completed', value: stats.completed, color: '#10B981' },
                  { label: 'Best Score', value: stats.bestScore ? `${stats.bestScore}/10` : '—', color: '#F59E0B' },
                  { label: 'Avg Score', value: stats.avgScore ? `${stats.avgScore}/10` : '—', color: '#8B5CF6' },
                ].map(s => (
                  <div key={s.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: '#64748B' }}>{s.label}</span>
                    <span style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 16, color: s.color }}>{s.value}</span>
                  </div>
                ))}
                {/* Mini score history chart */}
                {stats.history?.length > 1 && (
                  <div style={{ marginTop: 8 }}>
                    <div style={{ fontSize: 11, color: '#475569', marginBottom: 8 }}>Score Trend</div>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 48 }}>
                      {stats.history.slice(-10).map((h: any, i: number) => {
                        const pct = (h.score / 10) * 100;
                        const clr = h.score >= 8 ? '#10B981' : h.score >= 6 ? '#F59E0B' : '#EF4444';
                        return (
                          <div key={i} title={`${h.score}/10`} style={{ flex: 1, borderRadius: '3px 3px 0 0', background: clr, height: `${pct}%`, opacity: 0.8, minHeight: 4, transition: 'height 0.5s ease' }} />
                        );
                      })}
                    </div>
                    <div style={{ fontSize: 10, color: '#334155', marginTop: 4 }}>Last {Math.min(stats.history.length, 10)} sessions</div>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '20px 0', color: '#475569', fontSize: 13 }}>
                No interview data yet.<br />
                <button className="btn-ghost" onClick={() => setView('dashboard')} style={{ marginTop: 12, fontSize: 12 }}>Start your first mock →</button>
              </div>
            )}
          </div>

          <div style={{ background: '#0d1120', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: '20px' }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 600, fontSize: 14, color: 'white', marginBottom: 14 }}>Quick Actions</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { icon: '🎙', label: 'New Mock Interview', action: () => setView('dashboard') },
                { icon: '🏆', label: 'View Leaderboard', action: () => setView('leaderboard') },
                { icon: '💸', label: 'Transfer Coins', action: () => setView('transfer') },
                { icon: '🪙', label: 'Buy More Coins', action: () => setView('payment') },
              ].map(a => (
                <button key={a.label} className="btn-ghost" onClick={a.action} style={{ justifyContent: 'flex-start', padding: '10px 14px', fontSize: 13 }}>
                  <span>{a.icon}</span> {a.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        .btn-primary{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:linear-gradient(135deg,#3B82F6,#8B5CF6);color:white;font-weight:600;font-size:13px;padding:10px 20px;border-radius:10px;border:none;cursor:pointer;font-family:'DM Sans',sans-serif;}
        .btn-primary:disabled{opacity:0.5;cursor:not-allowed;}
        .btn-ghost{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);color:#94A3B8;font-size:12px;padding:7px 14px;border-radius:8px;cursor:pointer;transition:background 0.15s;font-family:'DM Sans',sans-serif;width:100%;}
        .btn-ghost:hover{background:rgba(255,255,255,0.1);color:white;}
        .inp{width:100%;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:10px 14px;font-size:13px;color:white;font-family:'DM Sans',sans-serif;outline:none;transition:border-color 0.15s;}
        .inp:focus{border-color:#3B82F6;} .inp::placeholder{color:#475569;}
      `}</style>
    </div>
  );
};
