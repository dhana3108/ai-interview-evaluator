import React, { useEffect, useRef, useState } from 'react';
import type { User, View } from './App';
import { api } from '../services/api';
import { Recorder } from '../widgets/Recorder';

interface Interview {
  id: number;
  mode: string;
  title: string;
  description: string;
  scheduled_at?: string;
  status: string;
  score: number | null;
  video_path?: string | null;
  created_at: string;
  strengths?: string;
  improvements?: string;
  feedback?: string;
  categories?: { communication: number; technical: number; confidence: number; structure: number } | null;
  question_feedbacks?: Array<{
    question_number: number;
    score: number;
    status: 'answered' | 'skipped' | 'partial';
    feedback: string;
    what_they_said: string;
    what_they_should_have_said: string;
  }> | null;
}

interface Props {
  token: string | null;
  user: User | null;
  setUser: (u: User | null) => void;
  setToken: (t: string | null) => void;
  setView: (v: View) => void;
}

function Toast({ msg, type }: { msg: string; type: 'success' | 'error' }) {
  return (
    <div style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 999, padding: '12px 18px', borderRadius: 12, background: type === 'success' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)', border: `1px solid ${type === 'success' ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`, color: type === 'success' ? '#6EE7B7' : '#FCA5A5', fontSize: 13, maxWidth: 320, boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
      {msg}
    </div>
  );
}

export const Dashboard: React.FC<Props> = ({ token, user, setUser, setToken, setView }) => {
  const [mode, setMode] = useState<'experience' | 'job_description'>('experience');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [selectedInterview, setSelectedInterview] = useState<Interview | null>(null);
  const [generatedQuestions, setGeneratedQuestions] = useState<string[]>([]);
  const [generatingQ, setGeneratingQ] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [activeTab, setActiveTab] = useState<'record' | 'history'>('record');
  const [feedbackInterview, setFeedbackInterview] = useState<Interview | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [pollingId, setPollingId] = useState<number | null>(null);
  const recorderRef = useRef<HTMLDivElement | null>(null);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const refreshInterviews = async () => {
    if (!token) return;
    const list = await api.get<Interview[]>('/interviews', token);
    setInterviews(list);
  };

  const refreshStats = async () => {
    if (!token) return;
    try { const s = await api.get<any>('/stats', token); setStats(s); } catch {}
  };

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const me = await api.get<User>('/me', token);
        setUser(me);
        await refreshInterviews();
        await refreshStats();
      } catch {}
    })();
  }, [token]);

  // Poll for processing interviews
  useEffect(() => {
    const processing = interviews.some(i => i.status === 'processing');
    if (processing && !pollingId) {
      const id = window.setInterval(async () => {
        await refreshInterviews();
        await refreshStats();
      }, 5000);
      setPollingId(id as unknown as number);
    } else if (!processing && pollingId) {
      window.clearInterval(pollingId);
      setPollingId(null);
    }
    return () => { if (pollingId) window.clearInterval(pollingId); };
  }, [interviews]);

  if (!token || !user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#060812' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#94A3B8', marginBottom: 16 }}>Session expired. Please log in again.</p>
          <button className="btn-primary" onClick={() => setView('landing')}>Back to Login</button>
        </div>
      </div>
    );
  }

  const handleCreateInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setLoading(true);
    setGeneratingQ(true);
    try {
      const body = {
        mode, title: title || (mode === 'experience' ? 'Experience Mock Round' : 'JD-Based Mock Round'),
        description, scheduledAt: new Date().toISOString(),
      };
      // Generate questions first
      let qs: string[] = [];
      try {
        const qRes = await api.post<{ questions: string[] }>('/generate-questions', { mode, description }, token);
        qs = qRes.questions;
      } catch {}
      setGeneratingQ(false);
      if (qs.length < 5) {
        qs = [
          'Give a crisp self-introduction: who you are, your studies, and your target roles.',
          'Describe your top 2–3 technical strengths with concrete project examples.',
          'Walk through your best project — the problem, your contribution, and a technical challenge.',
          'Explain a data structure or algorithm you\'re confident about and where you applied it.',
          'Tell me about a time you failed or got stuck. What happened and what did you learn?',
        ];
      }
      setGeneratedQuestions(qs);
      const created = await api.post<{ id: number; status: string }>('/interviews', body, token);
      const me = await api.get<User>('/me', token);
      setUser(me);
      await refreshInterviews();
      setSelectedInterview({ id: created.id, mode: body.mode, title: body.title, description: body.description, status: created.status, score: null, created_at: new Date().toISOString() });
      setActiveTab('record');
      setTimeout(() => recorderRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    } catch (err: any) {
      showToast(err?.message || 'Failed to create interview', 'error');
    } finally {
      setLoading(false);
      setGeneratingQ(false);
    }
  };

  const displayName = user.name || user.email.split('@')[0];
  const completedInterviews = interviews.filter(i => i.score != null);
  const avgScore = completedInterviews.length
    ? (completedInterviews.reduce((s, i) => s + (i.score || 0), 0) / completedInterviews.length).toFixed(1)
    : null;
  const bestScore = completedInterviews.length ? Math.max(...completedInterviews.map(i => i.score || 0)) : null;

  return (
    <div style={{ minHeight: '100vh', background: '#060812', fontFamily: "'DM Sans', sans-serif" }}>
      {toast && <Toast msg={toast.message} type={toast.type} />}

      {/* Header */}
      <header style={{ position: 'sticky', top: 0, zIndex: 50, borderBottom: '1px solid rgba(255,255,255,0.05)', backdropFilter: 'blur(20px)', background: 'rgba(6,8,18,0.85)' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, #3B82F6, #8B5CF6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 12, color: 'white' }}>AI</div>
            <span style={{ fontFamily: "'Syne', sans-serif", fontWeight: 600, fontSize: 14, color: 'white' }}>AI Interview Evaluator</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {/* Coin badge */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 20, padding: '5px 12px' }}>
              <span style={{ fontSize: 13 }}>🪙</span>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#FCD34D' }}>{user.credits}</span>
            </div>
            {/* Nav links */}
            {[
              { label: '🏆 Board', view: 'leaderboard' as View },
              { label: '💸 Transfer', view: 'transfer' as View },
              { label: '+ Buy', view: 'payment' as View },
            ].map(n => (
              <button key={n.view} className="btn-ghost" onClick={() => setView(n.view)} style={{ fontSize: 12 }}>{n.label}</button>
            ))}
            <div style={{ position: 'relative' }}>
              <button className="btn-ghost" onClick={() => setShowMenu(v => !v)} style={{ fontSize: 12, gap: 8 }}>
                <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'linear-gradient(135deg, #3B82F6, #8B5CF6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: 'white' }}>
                  {displayName[0].toUpperCase()}
                </div>
                {displayName}
                <span style={{ fontSize: 9, opacity: 0.5 }}>▼</span>
              </button>
              {showMenu && (
                <div style={{ position: 'absolute', right: 0, top: 42, width: 160, background: '#0d1120', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, overflow: 'hidden', boxShadow: '0 16px 48px rgba(0,0,0,0.5)', zIndex: 100 }}>
                  {[
                    { label: '👤 Profile', action: () => { setShowMenu(false); setView('profile'); } },
                    { label: '🏆 Leaderboard', action: () => { setShowMenu(false); setView('leaderboard'); } },
                    { label: '🚪 Log Out', action: () => { setToken(null); setUser(null); setView('landing'); } },
                  ].map(item => (
                    <button key={item.label} onClick={item.action} style={{ display: 'block', width: '100%', padding: '11px 14px', textAlign: 'left', background: 'none', border: 'none', color: '#94A3B8', fontSize: 13, cursor: 'pointer', borderBottom: '1px solid rgba(255,255,255,0.05)' }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.05)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'none')}>
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1200, margin: '0 auto', padding: '24px', display: 'grid', gridTemplateColumns: '1fr 380px', gap: 24 }}>
        {/* Left column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Stats row */}
          {(stats || completedInterviews.length > 0) && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
              {[
                { label: 'Total Attempts', value: interviews.length, color: '#3B82F6' },
                { label: 'Completed', value: completedInterviews.length, color: '#10B981' },
                { label: 'Avg Score', value: avgScore ? `${avgScore}/10` : '—', color: '#F59E0B' },
                { label: 'Best Score', value: bestScore ? `${bestScore}/10` : '—', color: '#8B5CF6' },
              ].map(s => (
                <div key={s.label} style={{ background: '#0d1120', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 12, padding: '14px 16px' }}>
                  <div style={{ fontSize: 11, color: '#64748B', marginBottom: 6 }}>{s.label}</div>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 20, fontWeight: 700, color: s.color }}>{s.value}</div>
                </div>
              ))}
            </div>
          )}

          {/* Setup card */}
          <div style={{ background: '#0d1120', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: '22px' }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 16, color: 'white', marginBottom: 4 }}>Set Up Your Mock Interview</div>
            <p style={{ fontSize: 12, color: '#64748B', marginBottom: 20 }}>Each session costs 1 coin. AI generates personalized questions for you.</p>

            <form onSubmit={handleCreateInterview} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Mode toggle */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, background: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: 3 }}>
                {[
                  { val: 'experience', label: '🎯 Know My Topics' },
                  { val: 'job_description', label: '📄 Have a Job Description' },
                ].map(opt => (
                  <button key={opt.val} type="button" onClick={() => setMode(opt.val as any)}
                    style={{ padding: '9px', borderRadius: 8, border: 'none', fontSize: 12, fontWeight: 500, cursor: 'pointer', background: mode === opt.val ? 'linear-gradient(135deg, #3B82F6, #8B5CF6)' : 'transparent', color: mode === opt.val ? 'white' : '#64748B', transition: 'all 0.2s', fontFamily: "'DM Sans', sans-serif" }}>
                    {opt.label}
                  </button>
                ))}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6, fontWeight: 500 }}>
                  {mode === 'experience' ? 'Topics / Skills (e.g. DSA, React, DBMS, projects)' : 'Paste Job Description'}
                </label>
                <textarea className="inp" required value={description} onChange={e => setDescription(e.target.value)} rows={4}
                  placeholder={mode === 'experience' ? 'Data Structures, DBMS, OOPS, React, my e-commerce project…' : 'Paste the full JD from LinkedIn or company website…'}
                  style={{ resize: 'vertical', lineHeight: 1.6 }} />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6, fontWeight: 500 }}>Session Title (optional)</label>
                <input className="inp" value={title} onChange={e => setTitle(e.target.value)} placeholder="SDE Internship Mock, DBMS Viva, HR Round…" />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ fontSize: 12, color: '#64748B' }}>
                  Costs <span style={{ color: '#FCD34D', fontWeight: 600 }}>1 coin</span> · You have <span style={{ color: '#FCD34D', fontWeight: 600 }}>{user.credits}</span>
                </div>
                <button type="submit" className="btn-primary" disabled={loading || user.credits <= 0} style={{ padding: '10px 20px' }}>
                  {generatingQ ? '✨ Generating questions…' : loading ? '⏳ Setting up…' : '🎙 Generate & Start'}
                </button>
              </div>
              {user.credits <= 0 && (
                <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: '#FCA5A5', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>⚠️ No coins left</span>
                  <button className="btn-primary" onClick={() => setView('payment')} style={{ padding: '6px 14px', fontSize: 12, background: '#3B82F6' }}>Buy Coins</button>
                </div>
              )}
            </form>
          </div>

          {/* Recorder section */}
          {selectedInterview && (
            <div ref={recorderRef} style={{ background: '#0d1120', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 16, padding: '22px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <div>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 15, color: 'white' }}>
                    🎙 {selectedInterview.title}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748B', marginTop: 3 }}>
                    {generatedQuestions.length > 0 ? '✨ AI-generated questions ready' : 'Default questions loaded'} · Answer in STAR format
                  </div>
                </div>
                <button className="btn-ghost" onClick={() => setSelectedInterview(null)} style={{ fontSize: 11 }}>✕ Cancel</button>
              </div>
              <Recorder
                interviewId={selectedInterview.id}
                token={token}
                questions={generatedQuestions}
                onUploaded={refreshInterviews}
                onUploadComplete={() => {
                  showToast('Recording submitted! AI evaluation in progress…', 'success');
                  setActiveTab('history');
                }}
                onUploadError={msg => showToast(msg, 'error')}
              />
            </div>
          )}
        </div>

        {/* Right column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Tabs */}
          <div style={{ display: 'flex', gap: 2, background: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: 3 }}>
            {[{ id: 'history', label: '📋 My Attempts' }, { id: 'record', label: '🔴 Active' }].map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id as any)}
                style={{ flex: 1, padding: '8px', borderRadius: 8, border: 'none', fontSize: 12, fontWeight: 500, cursor: 'pointer', background: activeTab === tab.id ? 'rgba(255,255,255,0.08)' : 'transparent', color: activeTab === tab.id ? 'white' : '#64748B', transition: 'all 0.2s', fontFamily: "'DM Sans', sans-serif" }}>
                {tab.label}
              </button>
            ))}
          </div>

          {/* History list */}
          {activeTab === 'history' && (
            <div style={{ background: '#0d1120', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: '18px', maxHeight: 500, overflowY: 'auto' }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 600, fontSize: 14, color: 'white', marginBottom: 14 }}>Interview History</div>
              {interviews.length === 0 && (
                <div style={{ textAlign: 'center', padding: '32px 0', color: '#475569' }}>
                  <div style={{ fontSize: 32, marginBottom: 10 }}>🎯</div>
                  <div style={{ fontSize: 13 }}>No interviews yet. Set one up on the left!</div>
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {interviews.map(iv => {
                  const statusColor = iv.status === 'completed' ? '#10B981' : iv.status === 'processing' ? '#F59E0B' : iv.status === 'failed' ? '#EF4444' : '#64748B';
                  return (
                    <div key={iv.id} className="card-hover" style={{ background: 'rgba(255,255,255,0.02)', border: `1px solid ${feedbackInterview?.id === iv.id ? 'rgba(59,130,246,0.3)' : 'rgba(255,255,255,0.05)'}`, borderRadius: 12, padding: '12px 14px', cursor: 'pointer' }}
                      onClick={async () => {
                        if (!token) return;
                        const fresh = await api.get<Interview>(`/interviews/${iv.id}`, token);
                        setFeedbackInterview(fresh);
                        setActiveTab('record');
                      }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 500, color: 'white', marginBottom: 3 }}>{iv.title}</div>
                          <div style={{ fontSize: 11, color: '#475569' }}>{new Date(iv.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {iv.score != null && (
                            <span style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 15, color: iv.score >= 8 ? '#10B981' : iv.score >= 6 ? '#F59E0B' : '#EF4444' }}>{iv.score}/10</span>
                          )}
                          <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 20, background: `${statusColor}15`, color: statusColor, border: `1px solid ${statusColor}30` }}>
                            {iv.status === 'processing' ? '⏳ Evaluating' : iv.status}
                          </span>
                        </div>
                      </div>
                      {iv.score != null && (
                        <div style={{ marginTop: 8, height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.06)' }}>
                          <div style={{ height: '100%', borderRadius: 2, background: `linear-gradient(90deg, ${iv.score >= 8 ? '#10B981' : '#F59E0B'}, ${iv.score >= 8 ? '#3B82F6' : '#EF4444'})`, width: `${iv.score * 10}%` }} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Feedback card */}
          {feedbackInterview && feedbackInterview.status === 'completed' && activeTab === 'record' && (
            <FeedbackCard interview={feedbackInterview} onClose={() => setFeedbackInterview(null)} />
          )}

          {feedbackInterview?.status === 'processing' && activeTab === 'record' && (
            <div style={{ background: '#0d1120', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 16, padding: '20px', textAlign: 'center' }}>
              <div style={{ fontSize: 28, marginBottom: 10 }}>🤖</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#FCD34D', marginBottom: 6 }}>AI is evaluating your performance…</div>
              <div style={{ fontSize: 12, color: '#64748B' }}>This usually takes 30–60 seconds. The page will update automatically.</div>
              <div style={{ marginTop: 14, height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                <div className="shimmer" style={{ height: '100%', borderRadius: 2, background: 'linear-gradient(90deg, #F59E0B, #3B82F6)', width: '60%' }} />
              </div>
            </div>
          )}
        </div>
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:wght@300;400;500;600&display=swap');
        * { box-sizing: border-box; }
        .btn-primary { display:inline-flex;align-items:center;justify-content:center;gap:8px;background:linear-gradient(135deg,#3B82F6,#8B5CF6);color:white;font-weight:600;font-size:13px;padding:10px 20px;border-radius:10px;border:none;cursor:pointer;transition:opacity 0.15s,transform 0.1s;font-family:'DM Sans',sans-serif; }
        .btn-primary:hover{opacity:0.9;transform:translateY(-1px);} .btn-primary:disabled{opacity:0.5;cursor:not-allowed;transform:none;}
        .btn-ghost{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);color:#94A3B8;font-size:12px;padding:7px 14px;border-radius:8px;cursor:pointer;transition:background 0.15s,color 0.15s;font-family:'DM Sans',sans-serif;}
        .btn-ghost:hover{background:rgba(255,255,255,0.1);color:white;}
        .inp{width:100%;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:10px 14px;font-size:13px;color:white;font-family:'DM Sans',sans-serif;outline:none;transition:border-color 0.15s;}
        .inp:focus{border-color:#3B82F6;} .inp::placeholder{color:#475569;}
        .card-hover{transition:transform 0.2s,box-shadow 0.2s;} .card-hover:hover{transform:translateY(-1px);box-shadow:0 8px 30px rgba(0,0,0,0.3);}
        @keyframes shimmer{from{background-position:-400px 0}to{background-position:400px 0}}
        .shimmer{background:linear-gradient(90deg,rgba(255,255,255,0.03) 0%,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.03) 100%);background-size:800px 100%;animation:shimmer 1.5s infinite;}
        @keyframes recordPulse{0%,100%{box-shadow:0 0 0 0 rgba(239,68,68,0.7)}50%{box-shadow:0 0 0 8px rgba(239,68,68,0)}}
        .record-pulse{animation:recordPulse 1.5s infinite;}
      `}</style>
    </div>
  );
};

function FeedbackCard({ interview, onClose }: { interview: Interview; onClose: () => void }) {
  const cats = interview.categories;
  const qFeedbacks: any[] = (interview as any).question_feedbacks || [];
  const catColors: Record<string, string> = {
    communication: '#3B82F6', technical: '#8B5CF6', confidence: '#10B981', structure: '#F59E0B',
  };

  return (
    <div style={{ background: '#0d1120', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 16, padding: '20px', maxHeight: '80vh', overflowY: 'auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 15, color: '#6EE7B7' }}>✨ AI Feedback Ready</div>
          <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{interview.title}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ScoreRing score={interview.score!} />
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#475569', cursor: 'pointer', fontSize: 16 }}>✕</button>
        </div>
      </div>

      {/* Category breakdown */}
      {cats && (
        <div style={{ marginBottom: 16, background: 'rgba(255,255,255,0.02)', borderRadius: 10, padding: '12px 14px' }}>
          <div style={{ fontSize: 11, color: '#475569', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>Score Breakdown</div>
          {Object.entries(cats).map(([k, v]) => (
            <CategoryBar key={k} label={k.charAt(0).toUpperCase() + k.slice(1)} value={v as number} color={catColors[k] || '#3B82F6'} />
          ))}
        </div>
      )}

      {/* Overall feedback */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        {[
          { label: '💪 Strengths', text: interview.strengths, color: '#10B981', bg: 'rgba(16,185,129,0.06)' },
          { label: '🎯 Improvements', text: interview.improvements, color: '#F59E0B', bg: 'rgba(245,158,11,0.06)' },
          { label: '📝 Coaching Notes', text: interview.feedback, color: '#94A3B8', bg: 'rgba(255,255,255,0.03)' },
        ].map(item => (
          <div key={item.label} style={{ background: item.bg, border: `1px solid ${item.color}20`, borderRadius: 10, padding: '11px 14px' }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: item.color, marginBottom: 5 }}>{item.label}</div>
            <p style={{ fontSize: 12, color: '#CBD5E1', lineHeight: 1.65, margin: 0 }}>{item.text || 'Not captured.'}</p>
          </div>
        ))}
      </div>

      {/* Per-question feedback */}
      {qFeedbacks.length > 0 && (
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
            📋 Question-by-Question Breakdown
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {qFeedbacks.map((qf: any, i: number) => {
              const isSkipped = qf.status === 'skipped';
              const isPartial = qf.status === 'partial';
              const borderColor = isSkipped ? 'rgba(239,68,68,0.3)' : isPartial ? 'rgba(245,158,11,0.3)' : 'rgba(16,185,129,0.2)';
              const bgColor    = isSkipped ? 'rgba(239,68,68,0.05)'  : isPartial ? 'rgba(245,158,11,0.05)'  : 'rgba(16,185,129,0.04)';
              const badgeColor = isSkipped ? '#FCA5A5' : isPartial ? '#FCD34D' : '#6EE7B7';
              const badgeBg    = isSkipped ? 'rgba(239,68,68,0.12)' : isPartial ? 'rgba(245,158,11,0.12)' : 'rgba(16,185,129,0.12)';
              const scoreColor = isSkipped ? '#EF4444' : qf.score >= 7 ? '#10B981' : '#F59E0B';

              return (
                <div key={i} style={{ background: bgColor, border: `1px solid ${borderColor}`, borderRadius: 12, padding: '13px 15px' }}>
                  {/* Q header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8, gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>Q{qf.question_number}</span>
                        <span style={{ fontSize: 10, fontWeight: 600, background: badgeBg, color: badgeColor, borderRadius: 20, padding: '2px 8px' }}>
                          {isSkipped ? '⚠️ Skipped' : isPartial ? '⚡ Partial' : '✓ Answered'}
                        </span>
                      </div>
                      <p style={{ fontSize: 12, color: '#94A3B8', margin: 0, lineHeight: 1.5, fontStyle: 'italic' }}>
                        "{qf.what_they_said || 'No answer given'}"
                      </p>
                    </div>
                    <div style={{ textAlign: 'center', flexShrink: 0 }}>
                      <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 20, fontWeight: 800, color: scoreColor, lineHeight: 1 }}>{qf.score}</div>
                      <div style={{ fontSize: 9, color: '#475569' }}>/10</div>
                    </div>
                  </div>

                  {/* AI feedback for this question */}
                  <div style={{ fontSize: 12, color: '#CBD5E1', lineHeight: 1.6, marginBottom: isSkipped ? 8 : 0 }}>
                    {qf.feedback}
                  </div>

                  {/* What they should have said (shown for skipped/partial) */}
                  {(isSkipped || isPartial) && qf.what_they_should_have_said && (
                    <div style={{ marginTop: 8, background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 8, padding: '8px 12px' }}>
                      <div style={{ fontSize: 10, color: '#93C5FD', fontWeight: 600, marginBottom: 4 }}>💡 IDEAL APPROACH</div>
                      <div style={{ fontSize: 11, color: '#BFDBFE', lineHeight: 1.6 }}>{qf.what_they_should_have_said}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Watch recording button */}
      {interview.video_path && (
        <button
          className="btn-ghost"
          onClick={() => window.open(`http://localhost:4000${interview.video_path}`, '_blank')}
          style={{ width: '100%', marginTop: 14, justifyContent: 'center', padding: '10px', fontSize: 12 }}>
          📹 Watch Your Recording
        </button>
      )}
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const r = 34;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - score / 10);
  const color = score >= 8 ? '#10B981' : score >= 6 ? '#F59E0B' : '#EF4444';
  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width="80" height="80" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="5" />
        <circle cx="40" cy="40" r={r} fill="none" stroke={color} strokeWidth="5"
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.4,0,0.2,1)' }} />
      </svg>
      <div style={{ position: 'absolute', textAlign: 'center' }}>
        <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 800, color }}>{score}</div>
        <div style={{ fontSize: 9, color: '#64748B' }}>/10</div>
      </div>
    </div>
  );
}

function CategoryBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94A3B8', marginBottom: 4 }}>
        <span>{label}</span><span style={{ fontWeight: 600, color }}>{value}/10</span>
      </div>
      <div style={{ height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.06)' }}>
        <div style={{ height: '100%', borderRadius: 2, background: color, width: `${value * 10}%`, transition: 'width 0.8s ease' }} />
      </div>
    </div>
  );
}
