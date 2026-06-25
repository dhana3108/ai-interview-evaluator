import React, { useEffect, useState } from 'react';
import type { User, View } from './App';
import { api } from '../services/api';

interface LeaderboardRow {
  id: number;
  email: string;
  display_name: string;
  best_score: number;
  attempts: number;
  avg_score: number;
}

interface Props {
  token: string | null;
  user: User | null;
  setToken: (t: string | null) => void;
  setView: (v: View) => void;
  setUser?: (u: User | null) => void;
}

const medals = ['🥇', '🥈', '🥉'];
const rankColors = ['#F59E0B', '#94A3B8', '#CD7F32'];

export const Leaderboard: React.FC<Props> = ({ token, user, setToken, setView }) => {
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const data = await api.get<LeaderboardRow[]>('/leaderboard', token);
        setRows(data);
      } catch {}
      finally { setLoading(false); }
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

  const filtered = rows.filter(r => (r.display_name || r.email).toLowerCase().includes(filter.toLowerCase()));
  const top3 = filtered.slice(0, 3);
  const rest = filtered.slice(3);
  const myRank = filtered.findIndex(r => r.id === user.id) + 1;

  return (
    <div style={{ minHeight: '100vh', background: '#060812', fontFamily: "'DM Sans', sans-serif" }}>
      {/* Bg orbs */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
        <div style={{ position: 'absolute', top: '10%', left: '20%', width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle, rgba(245,158,11,0.08) 0%, transparent 70%)', filter: 'blur(60px)' }} />
        <div style={{ position: 'absolute', bottom: '20%', right: '10%', width: 300, height: 300, borderRadius: '50%', background: 'radial-gradient(circle, rgba(139,92,246,0.08) 0%, transparent 70%)', filter: 'blur(60px)' }} />
      </div>

      {/* Header */}
      <header style={{ position: 'sticky', top: 0, zIndex: 50, borderBottom: '1px solid rgba(255,255,255,0.05)', backdropFilter: 'blur(20px)', background: 'rgba(6,8,18,0.85)' }}>
        <div style={{ maxWidth: 900, margin: '0 auto', padding: '0 24px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button className="btn-ghost" onClick={() => setView('dashboard')} style={{ fontSize: 12 }}>← Dashboard</button>
            <div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 15, color: 'white' }}>Leaderboard</div>
              <div style={{ fontSize: 11, color: '#475569' }}>Top performers across all mock interviews</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {myRank > 0 && (
              <div style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 20, padding: '4px 12px', fontSize: 12, color: '#93C5FD' }}>
                Your rank: #{myRank}
              </div>
            )}
            <button className="btn-ghost" onClick={() => { setToken(null); setView('landing'); }} style={{ fontSize: 12 }}>Log Out</button>
          </div>
        </div>
      </header>

      <main style={{ position: 'relative', zIndex: 1, maxWidth: 900, margin: '0 auto', padding: '32px 24px' }}>
        {/* Title */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🏆</div>
          <h1 style={{ fontFamily: "'Syne', sans-serif", fontSize: 32, fontWeight: 800, color: 'white', letterSpacing: '-0.02em', marginBottom: 8 }}>Hall of Fame</h1>
          <p style={{ fontSize: 14, color: '#64748B' }}>Top 10 students ranked by best interview score</p>
        </div>

        {/* Filter */}
        <div style={{ marginBottom: 28, display: 'flex', justifyContent: 'center' }}>
          <input
            style={{ width: '100%', maxWidth: 320, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: '10px 16px', fontSize: 13, color: 'white', outline: 'none', fontFamily: "'DM Sans', sans-serif" }}
            placeholder="🔍 Search by name or email…"
            value={filter}
            onChange={e => setFilter(e.target.value)}
          />
        </div>

        {loading && (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#475569' }}>
            <div style={{ fontSize: 28, marginBottom: 10 }}>⏳</div>
            <div style={{ fontSize: 13 }}>Loading leaderboard…</div>
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#475569' }}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>📭</div>
            <div style={{ fontSize: 14, marginBottom: 6 }}>No results yet</div>
            <div style={{ fontSize: 12 }}>Complete interviews to appear here</div>
          </div>
        )}

        {/* Top 3 podium */}
        {top3.length >= 2 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
            {top3.map((row, i) => {
              const isYou = row.id === user.id;
              return (
                <div key={row.id} style={{
                  background: i === 0 ? 'linear-gradient(135deg, rgba(245,158,11,0.12), rgba(245,158,11,0.04))' : '#0d1120',
                  border: `1px solid ${i === 0 ? 'rgba(245,158,11,0.35)' : 'rgba(255,255,255,0.07)'}`,
                  borderRadius: 16,
                  padding: '24px 20px',
                  textAlign: 'center',
                  position: 'relative',
                  boxShadow: i === 0 ? '0 0 40px rgba(245,158,11,0.1)' : 'none',
                  transform: i === 0 ? 'translateY(-8px)' : 'none',
                  transition: 'transform 0.3s',
                }}>
                  {isYou && (
                    <div style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)', borderRadius: 20, padding: '2px 8px', fontSize: 10, color: '#93C5FD', fontWeight: 600 }}>YOU</div>
                  )}
                  <div style={{ fontSize: 32, marginBottom: 10 }}>{medals[i]}</div>
                  <div style={{ width: 52, height: 52, borderRadius: '50%', background: `linear-gradient(135deg, ${rankColors[i]}40, ${rankColors[i]}20)`, border: `2px solid ${rankColors[i]}60`, margin: '0 auto 12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 18, color: rankColors[i] }}>
                    {(row.display_name || row.email)[0].toUpperCase()}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'white', marginBottom: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.display_name || row.email.split('@')[0]}</div>
                  <div style={{ fontSize: 11, color: '#64748B', marginBottom: 12 }}>{row.attempts} attempt{row.attempts !== 1 ? 's' : ''}</div>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 28, fontWeight: 800, color: rankColors[i] }}>{row.best_score}</div>
                  <div style={{ fontSize: 10, color: '#64748B' }}>Best Score /10</div>
                  {row.avg_score && (
                    <div style={{ marginTop: 8, fontSize: 11, color: '#475569' }}>avg {row.avg_score}/10</div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Rest of leaderboard */}
        {rest.length > 0 && (
          <div style={{ background: '#0d1120', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, overflow: 'hidden' }}>
            {rest.map((row, idx) => {
              const rank = idx + 4;
              const isYou = row.id === user.id;
              return (
                <div key={row.id} style={{
                  display: 'flex', alignItems: 'center', gap: 16, padding: '14px 20px',
                  borderBottom: '1px solid rgba(255,255,255,0.04)',
                  background: isYou ? 'rgba(59,130,246,0.05)' : 'transparent',
                }}>
                  <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600, color: '#64748B', flexShrink: 0 }}>
                    #{rank}
                  </div>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, rgba(59,130,246,0.3), rgba(139,92,246,0.3))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 14, color: 'white', flexShrink: 0 }}>
                    {(row.display_name || row.email)[0].toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'white', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {row.display_name || row.email.split('@')[0]}
                      {isYou && <span style={{ marginLeft: 8, fontSize: 10, background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)', borderRadius: 20, padding: '1px 7px', color: '#93C5FD' }}>You</span>}
                    </div>
                    <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{row.attempts} attempt{row.attempts !== 1 ? 's' : ''} · avg {row.avg_score}/10</div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 700, color: row.best_score >= 8 ? '#10B981' : row.best_score >= 6 ? '#F59E0B' : '#EF4444' }}>{row.best_score}/10</div>
                    <div style={{ fontSize: 10, color: '#475569' }}>best</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        .btn-primary{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:linear-gradient(135deg,#3B82F6,#8B5CF6);color:white;font-weight:600;font-size:13px;padding:10px 20px;border-radius:10px;border:none;cursor:pointer;font-family:'DM Sans',sans-serif;}
        .btn-ghost{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);color:#94A3B8;font-size:12px;padding:7px 14px;border-radius:8px;cursor:pointer;transition:background 0.15s;font-family:'DM Sans',sans-serif;}
        .btn-ghost:hover{background:rgba(255,255,255,0.1);color:white;}
      `}</style>
    </div>
  );
};
