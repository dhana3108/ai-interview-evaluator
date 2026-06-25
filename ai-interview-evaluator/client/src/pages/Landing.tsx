import React, { useState } from 'react';
import type { User, View } from './App';
import { api } from '../services/api';

interface Props {
  onGetStarted: () => void;
  token: string | null;
  setToken: (t: string | null) => void;
  setUser: (u: User | null) => void;
  setView?: (v: View) => void;
}

export const Landing: React.FC<Props> = ({ onGetStarted, token, setToken, setUser }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const endpoint = isLogin ? '/auth/login' : '/auth/register';
      const res = await api.post<{ token: string }>(endpoint, { email, password });
      setToken(res.token);
      const me = await api.get<User>('/me', res.token);
      setUser(me);
      onGetStarted();
    } catch (err: any) {
      setError(err?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: '🎯', title: 'AI-Powered Questions', desc: 'Dynamic questions generated from your JD or topics' },
    { icon: '📹', title: 'Video Recording', desc: '5-minute mock rounds with real-time question display' },
    { icon: '🧠', title: 'Unique AI Scoring', desc: 'Every attempt gets a fresh, transcript-based evaluation' },
    { icon: '📊', title: 'Detailed Analytics', desc: 'Track your progress with score trends and breakdowns' },
    { icon: '🏆', title: 'Leaderboard', desc: 'Compete with peers and see where you rank' },
    { icon: '💬', title: 'Personalized Feedback', desc: 'Strengths, improvements, and coaching notes per attempt' },
  ];

  return (
    <div style={{ minHeight: '100vh', background: '#060812', fontFamily: "'DM Sans', sans-serif", overflow: 'hidden' }}>
      {/* Background orbs */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
        <div style={{ position: 'absolute', top: '-10%', left: '-5%', width: 600, height: 600, borderRadius: '50%', background: 'radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 70%)', filter: 'blur(40px)' }} />
        <div style={{ position: 'absolute', top: '20%', right: '-10%', width: 500, height: 500, borderRadius: '50%', background: 'radial-gradient(circle, rgba(139,92,246,0.1) 0%, transparent 70%)', filter: 'blur(40px)' }} />
        <div style={{ position: 'absolute', bottom: '0', left: '30%', width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle, rgba(16,185,129,0.08) 0%, transparent 70%)', filter: 'blur(40px)' }} />
      </div>

      {/* Nav */}
      <header style={{ position: 'sticky', top: 0, zIndex: 50, borderBottom: '1px solid rgba(255,255,255,0.05)', backdropFilter: 'blur(20px)', background: 'rgba(6,8,18,0.8)' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px', height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #3B82F6, #8B5CF6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 14, color: 'white' }}>AI</div>
            <div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 15, color: 'white', letterSpacing: '-0.02em' }}>AI Interview Evaluator</div>
              <div style={{ fontSize: 11, color: '#64748B' }}>Powered by Claude AI</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: '#64748B', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 20, padding: '3px 10px' }}>
              <span style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: '#10B981', marginRight: 6, verticalAlign: 'middle' }} />
              Live
            </span>
            {token && (
              <button className="btn-ghost" onClick={onGetStarted}>Open Dashboard →</button>
            )}
          </div>
        </div>
      </header>

      <main style={{ position: 'relative', zIndex: 1 }}>
        {/* Hero */}
        <section style={{ maxWidth: 1200, margin: '0 auto', padding: '80px 24px 60px', display: 'grid', gridTemplateColumns: '1fr 380px', gap: 60, alignItems: 'center' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 20, padding: '5px 14px', marginBottom: 28 }}>
              <span style={{ fontSize: 11, color: '#93C5FD', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>✦ College Placement Prep</span>
            </div>
            <h1 style={{ fontFamily: "'Syne', sans-serif", fontSize: 'clamp(36px, 5vw, 56px)', fontWeight: 800, lineHeight: 1.05, letterSpacing: '-0.03em', color: 'white', marginBottom: 20 }}>
              Ace Your Next{' '}
              <span style={{ background: 'linear-gradient(135deg, #3B82F6 0%, #8B5CF6 50%, #10B981 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                Interview
              </span>
              {' '}with Real AI Feedback
            </h1>
            <p style={{ fontSize: 16, color: '#94A3B8', lineHeight: 1.7, maxWidth: 500, marginBottom: 36 }}>
              Record 5-minute mock interviews, get AI-generated questions tailored to your JD,
              and receive unique scores with detailed coaching feedback — every single attempt.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 48 }}>
              <button className="btn-primary" onClick={onGetStarted} style={{ padding: '12px 24px', fontSize: 14 }}>
                Start Free Mock Interview
                <span style={{ background: 'rgba(255,255,255,0.15)', borderRadius: 6, padding: '2px 8px', fontSize: 11 }}>5 FREE coins</span>
              </button>
              <button className="btn-ghost" style={{ padding: '12px 20px', fontSize: 13 }}>See how it works ↓</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
              {[['500+', 'Mock Interviews'], ['4.8★', 'Avg Rating'], ['< 2min', 'AI Feedback']].map(([val, label]) => (
                <div key={label} style={{ textAlign: 'center', padding: '16px', background: 'rgba(255,255,255,0.03)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 22, fontWeight: 700, color: 'white', marginBottom: 4 }}>{val}</div>
                  <div style={{ fontSize: 11, color: '#64748B' }}>{label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Auth Card */}
          <div style={{ background: '#0d1120', borderRadius: 20, border: '1px solid rgba(255,255,255,0.08)', padding: 28, boxShadow: '0 40px 80px rgba(0,0,0,0.5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 18, color: 'white' }}>{isLogin ? 'Welcome Back' : 'Create Account'}</div>
                <div style={{ fontSize: 12, color: '#64748B', marginTop: 3 }}>{isLogin ? 'Sign in to your account' : 'Free — 5 coins on signup'}</div>
              </div>
              <button onClick={() => { setIsLogin(v => !v); setError(null); }} style={{ fontSize: 12, color: '#3B82F6', background: 'none', border: 'none', cursor: 'pointer' }}>
                {isLogin ? 'Sign up →' : '← Log in'}
              </button>
            </div>

            <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6, fontWeight: 500 }}>Email</label>
                <input className="inp" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@college.edu" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6, fontWeight: 500 }}>Password</label>
                <input className="inp" type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" />
              </div>
              {error && (
                <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: '#FCA5A5' }}>
                  {error}
                </div>
              )}
              <button type="submit" className="btn-primary" disabled={loading} style={{ padding: '13px', fontSize: 14, marginTop: 4 }}>
                {loading ? '⏳ Please wait…' : isLogin ? 'Sign In & Open Dashboard' : 'Create Free Account'}
              </button>
              {!isLogin && (
                <p style={{ fontSize: 11, color: '#475569', textAlign: 'center', lineHeight: 1.5 }}>
                  No credit card needed. Your email is only used to sync your attempts and coins.
                </p>
              )}
            </form>

            <div style={{ marginTop: 20, paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ fontSize: 11, color: '#475569', marginBottom: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>What you get</div>
              {['AI-generated, role-specific questions', 'Unique score every attempt (no repeats)', 'Strengths, improvements & coaching notes'].map(item => (
                <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span style={{ color: '#10B981', fontSize: 12 }}>✓</span>
                  <span style={{ fontSize: 12, color: '#94A3B8' }}>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section style={{ maxWidth: 1200, margin: '0 auto', padding: '40px 24px 80px' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <div style={{ fontSize: 11, color: '#3B82F6', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 12 }}>Features</div>
            <h2 style={{ fontFamily: "'Syne', sans-serif", fontSize: 32, fontWeight: 700, color: 'white', letterSpacing: '-0.02em' }}>Everything you need to crack interviews</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
            {features.map(f => (
              <div key={f.title} className="card-hover" style={{ background: '#0d1120', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: '20px 22px' }}>
                <div style={{ fontSize: 26, marginBottom: 12 }}>{f.icon}</div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 600, fontSize: 15, color: 'white', marginBottom: 6 }}>{f.title}</div>
                <div style={{ fontSize: 13, color: '#64748B', lineHeight: 1.6 }}>{f.desc}</div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer style={{ borderTop: '1px solid rgba(255,255,255,0.05)', padding: '20px 24px', textAlign: 'center' }}>
        <span style={{ fontSize: 12, color: '#334155' }}>AI Interview Evaluator · Built for college placement prep · Powered by Claude AI</span>
      </footer>
    </div>
  );
};
