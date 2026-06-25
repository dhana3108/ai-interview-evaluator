import React, { useState } from 'react';
import type { User, View } from './App';
import { api } from '../services/api';

interface Props {
  token: string | null;
  user: User | null;
  setUser: (u: User | null) => void;
  setToken: (t: string | null) => void;
  setView: (v: View) => void;
}

export const TransferCoins: React.FC<Props> = ({ token, user, setUser, setToken, setView }) => {
  const [toEmail, setToEmail] = useState('');
  const [coins, setCoins] = useState<number | ''>('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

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

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !coins) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await api.post<{ message: string; credits: number }>('/credits/transfer', { toEmail, coins }, token);
      setResult({ success: true, message: res.message });
      setUser({ ...user, credits: res.credits });
      setToEmail('');
      setCoins('');
    } catch (err: any) {
      setResult({ success: false, message: err?.message || 'Transfer failed' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#060812', fontFamily: "'DM Sans', sans-serif" }}>
      <header style={{ position: 'sticky', top: 0, zIndex: 50, borderBottom: '1px solid rgba(255,255,255,0.05)', backdropFilter: 'blur(20px)', background: 'rgba(6,8,18,0.85)' }}>
        <div style={{ maxWidth: 600, margin: '0 auto', padding: '0 24px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button className="btn-ghost" onClick={() => setView('dashboard')} style={{ fontSize: 12 }}>← Dashboard</button>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 15, color: 'white' }}>Transfer Coins</div>
          </div>
          <span style={{ fontSize: 13, color: '#FCD34D' }}>🪙 {user.credits} coins</span>
        </div>
      </header>

      <main style={{ maxWidth: 480, margin: '60px auto', padding: '0 24px' }}>
        {/* Hero */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>💸</div>
          <h1 style={{ fontFamily: "'Syne', sans-serif", fontSize: 26, fontWeight: 800, color: 'white', marginBottom: 8 }}>Send Coins to a Friend</h1>
          <p style={{ fontSize: 13, color: '#64748B' }}>Share your coins with peers. They can use them for mock interviews.</p>
        </div>

        <div style={{ background: '#0d1120', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: '26px' }}>
          {/* Balance indicator */}
          <div style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.15)', borderRadius: 10, padding: '12px 16px', marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: 12, color: '#94A3B8' }}>Your balance</div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 20, fontWeight: 800, color: '#FCD34D' }}>🪙 {user.credits}</div>
          </div>

          {result && (
            <div style={{ background: result.success ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)', border: `1px solid ${result.success ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.25)'}`, borderRadius: 10, padding: '12px 14px', marginBottom: 20, fontSize: 13, color: result.success ? '#6EE7B7' : '#FCA5A5' }}>
              {result.success ? '✅ ' : '❌ '}{result.message}
            </div>
          )}

          <form onSubmit={handleTransfer} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6, fontWeight: 500 }}>Recipient Email</label>
              <input className="inp" type="email" required value={toEmail} onChange={e => setToEmail(e.target.value)} placeholder="friend@college.edu" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6, fontWeight: 500 }}>Amount to Send</label>
              <input className="inp" type="number" required min={1} max={user.credits} value={coins} onChange={e => setCoins(e.target.value ? Number(e.target.value) : '')} placeholder="How many coins?" />
              {coins && Number(coins) > 0 && (
                <div style={{ fontSize: 11, color: '#64748B', marginTop: 5 }}>
                  After transfer: <span style={{ color: '#FCD34D' }}>{user.credits - Number(coins)} coins</span> remaining
                </div>
              )}
            </div>
            <button type="submit" className="btn-primary" disabled={loading || !coins || Number(coins) <= 0 || Number(coins) > user.credits} style={{ padding: '13px', fontSize: 14 }}>
              {loading ? '⏳ Sending…' : `💸 Send ${coins || 0} Coins`}
            </button>
          </form>

          <div style={{ marginTop: 20, padding: '14px', background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.1)', borderRadius: 10 }}>
            <div style={{ fontSize: 11, color: '#64748B', lineHeight: 1.7 }}>
              🔒 Transfers are instant and irreversible.<br />
              Make sure you enter the correct email address before sending.
            </div>
          </div>
        </div>
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        .btn-primary{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:linear-gradient(135deg,#3B82F6,#8B5CF6);color:white;font-weight:600;font-size:13px;padding:10px 20px;border-radius:10px;border:none;cursor:pointer;font-family:'DM Sans',sans-serif;}
        .btn-primary:disabled{opacity:0.5;cursor:not-allowed;}
        .btn-ghost{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);color:#94A3B8;font-size:12px;padding:7px 14px;border-radius:8px;cursor:pointer;transition:background 0.15s;font-family:'DM Sans',sans-serif;}
        .btn-ghost:hover{background:rgba(255,255,255,0.1);color:white;}
        .inp{width:100%;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:10px 14px;font-size:13px;color:white;font-family:'DM Sans',sans-serif;outline:none;transition:border-color 0.15s;}
        .inp:focus{border-color:#3B82F6;} .inp::placeholder{color:#475569;}
      `}</style>
    </div>
  );
};
