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

const packages = [
  { coins: 5, label: 'Starter', price: '₹49', color: '#3B82F6', popular: false, perks: ['5 mock interviews', 'AI feedback', 'Leaderboard access'] },
  { coins: 15, label: 'Pro', price: '₹129', color: '#8B5CF6', popular: true, perks: ['15 mock interviews', 'Priority AI scoring', 'Score analytics', 'Category breakdown'] },
  { coins: 30, label: 'Unlimited', price: '₹199', color: '#10B981', popular: false, perks: ['30 mock interviews', 'All Pro features', 'Placement badge', 'Coin transfers'] },
];

export const Payment: React.FC<Props> = ({ token, user, setUser, setToken, setView }) => {
  const [selectedCoins, setSelectedCoins] = useState(15);
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const formatCard = (v: string) => v.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
  const formatExpiry = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0,2)}/${d.slice(2)}` : d; };

  const handlePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await api.post<{ message: string; credits: number }>('/credits/purchase', {
        coins: selectedCoins,
        cardName,
        cardNumber: cardNumber.replace(/\s/g, ''),
        expiry,
        cvv,
      }, token);
      setResult({ success: true, message: res.message });
      if (user) setUser({ ...user, credits: res.credits });
    } catch (err: any) {
      setResult({ success: false, message: err?.message || 'Payment failed' });
    } finally {
      setLoading(false);
    }
  };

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

  return (
    <div style={{ minHeight: '100vh', background: '#060812', fontFamily: "'DM Sans', sans-serif" }}>
      <header style={{ position: 'sticky', top: 0, zIndex: 50, borderBottom: '1px solid rgba(255,255,255,0.05)', backdropFilter: 'blur(20px)', background: 'rgba(6,8,18,0.85)' }}>
        <div style={{ maxWidth: 900, margin: '0 auto', padding: '0 24px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button className="btn-ghost" onClick={() => setView('dashboard')} style={{ fontSize: 12 }}>← Dashboard</button>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 15, color: 'white' }}>Buy Coins</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 13, color: '#FCD34D' }}>🪙 {user.credits} coins</span>
            <button className="btn-ghost" onClick={() => { setToken(null); setUser(null); setView('landing'); }} style={{ fontSize: 12 }}>Log Out</button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 900, margin: '0 auto', padding: '32px 24px', display: 'grid', gridTemplateColumns: '1fr 380px', gap: 28 }}>
        {/* Left: packages */}
        <div>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 24, fontWeight: 800, color: 'white', marginBottom: 6 }}>Choose a Package</div>
          <p style={{ fontSize: 13, color: '#64748B', marginBottom: 24 }}>Each coin = 1 mock interview session with AI evaluation</p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {packages.map(pkg => (
              <div key={pkg.coins} onClick={() => setSelectedCoins(pkg.coins)}
                style={{ background: selectedCoins === pkg.coins ? `linear-gradient(135deg, ${pkg.color}15, ${pkg.color}05)` : '#0d1120', border: `1.5px solid ${selectedCoins === pkg.coins ? pkg.color + '50' : 'rgba(255,255,255,0.07)'}`, borderRadius: 14, padding: '18px 20px', cursor: 'pointer', position: 'relative', transition: 'all 0.2s' }}>
                {pkg.popular && (
                  <div style={{ position: 'absolute', top: -10, right: 16, background: `linear-gradient(135deg, ${pkg.color}, ${pkg.color}cc)`, borderRadius: 20, padding: '3px 12px', fontSize: 10, fontWeight: 700, color: 'white', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Most Popular</div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 20, height: 20, borderRadius: '50%', border: `2px solid ${selectedCoins === pkg.coins ? pkg.color : 'rgba(255,255,255,0.2)'}`, background: selectedCoins === pkg.coins ? pkg.color : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {selectedCoins === pkg.coins && <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'white' }} />}
                    </div>
                    <div>
                      <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 15, color: 'white' }}>{pkg.label}</div>
                      <div style={{ fontSize: 12, color: '#64748B' }}>{pkg.coins} coins</div>
                    </div>
                  </div>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 22, fontWeight: 800, color: pkg.color }}>{pkg.price}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {pkg.perks.map(p => (
                    <span key={p} style={{ fontSize: 11, color: '#94A3B8', background: 'rgba(255,255,255,0.04)', borderRadius: 6, padding: '2px 8px' }}>✓ {p}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Demo notice */}
          <div style={{ marginTop: 20, background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 12, padding: '14px 16px' }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#FCD34D', marginBottom: 6 }}>🧪 Demo Mode</div>
            <div style={{ fontSize: 12, color: '#94A3B8', lineHeight: 1.6 }}>
              Use test card: <span style={{ color: 'white', fontFamily: 'monospace' }}>1111 1111 1111 1111</span><br />
              CVV: <span style={{ color: 'white', fontFamily: 'monospace' }}>111</span> · Expiry: any future date
            </div>
          </div>
        </div>

        {/* Right: payment form */}
        <div>
          <div style={{ background: '#0d1120', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: '24px' }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 16, color: 'white', marginBottom: 4 }}>Payment Details</div>
            <div style={{ fontSize: 12, color: '#64748B', marginBottom: 22 }}>Secure dummy checkout — no real charges</div>

            {result && (
              <div style={{ background: result.success ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)', border: `1px solid ${result.success ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.25)'}`, borderRadius: 10, padding: '12px 14px', marginBottom: 18, fontSize: 13, color: result.success ? '#6EE7B7' : '#FCA5A5' }}>
                {result.success ? '✅ ' : '❌ '}{result.message}
              </div>
            )}

            <form onSubmit={handlePurchase} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6, fontWeight: 500 }}>Cardholder Name</label>
                <input className="inp" required value={cardName} onChange={e => setCardName(e.target.value)} placeholder="Name on card" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6, fontWeight: 500 }}>Card Number</label>
                <input className="inp" required value={cardNumber} onChange={e => setCardNumber(formatCard(e.target.value))} placeholder="1111 1111 1111 1111" maxLength={19} style={{ fontFamily: 'monospace', letterSpacing: '0.1em' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6, fontWeight: 500 }}>Expiry</label>
                  <input className="inp" required value={expiry} onChange={e => setExpiry(formatExpiry(e.target.value))} placeholder="MM/YY" maxLength={5} style={{ fontFamily: 'monospace' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6, fontWeight: 500 }}>CVV</label>
                  <input className="inp" required value={cvv} onChange={e => setCvv(e.target.value.replace(/\D/g,'').slice(0,3))} placeholder="111" maxLength={3} style={{ fontFamily: 'monospace' }} />
                </div>
              </div>

              {/* Summary */}
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10, padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 12, color: '#64748B' }}>Order Summary</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'white', marginTop: 2 }}>{packages.find(p => p.coins === selectedCoins)?.label} — {selectedCoins} coins</div>
                </div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 20, fontWeight: 800, color: '#3B82F6' }}>{packages.find(p => p.coins === selectedCoins)?.price}</div>
              </div>

              <button type="submit" className="btn-primary" disabled={loading} style={{ padding: '13px', fontSize: 14 }}>
                {loading ? '⏳ Processing…' : `🪙 Buy ${selectedCoins} Coins`}
              </button>
            </form>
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
