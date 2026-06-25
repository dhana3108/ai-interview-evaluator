import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

interface Props {
  interviewId: number;
  token: string;
  questions: string[];
  onUploaded: () => void;
  onUploadComplete?: () => void;
  onUploadError?: (msg: string) => void;
}

interface QEntry {
  question: string;
  answer: string;      // speech text captured
  skipped: boolean;
  timeSpent: number;
}

type Status = 'idle' | 'recording' | 'uploading' | 'done' | 'error';

export const Recorder: React.FC<Props> = ({
  interviewId, token, questions,
  onUploaded, onUploadComplete, onUploadError,
}) => {
  // ── refs (never trigger re-render, safe inside intervals/callbacks) ──────────
  const videoRef        = useRef<HTMLVideoElement>(null);
  const mediaRecRef     = useRef<MediaRecorder | null>(null);
  const srRef           = useRef<any>(null);
  const chunksRef       = useRef<Blob[]>([]);
  const qaRef           = useRef<QEntry[]>([]);          // per-question data
  const idxRef          = useRef(0);                     // current question index
  const qTimerRef       = useRef(60);                    // seconds left on current Q
  const recordingRef    = useRef(false);                 // mirrors `recording` state for closures

  // ── state (only for UI rendering) ───────────────────────────────────────────
  const [recording,       setRecording]       = useState(false);
  const [timeLeft,        setTimeLeft]        = useState(300);
  const [qTimeLeft,       setQTimeLeft]       = useState(60);
  const [currentIndex,    setCurrentIndex]    = useState(0);
  const [status,          setStatus]          = useState<Status>('idle');
  const [statusMsg,       setStatusMsg]       = useState('');
  const [uploadPct,       setUploadPct]       = useState(0);
  const [liveText,        setLiveText]        = useState('');
  const [speechAvail,     setSpeechAvail]     = useState(false);
  // force re-render to refresh the skipped-badges
  const [tick,            setTick]            = useState(0);

  // ── Speech Recognition — created LAZILY inside startRecording ───────────────
  const startSR = useCallback(() => {
    // Get the constructor fresh inside the function — avoids module-level access issue
    const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    const sr = new SR();
    sr.continuous     = true;
    sr.interimResults = true;
    sr.lang           = 'en-IN';   // Indian English accent support

    let finalBuf = '';

    sr.onresult = (ev: any) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const txt = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) {
          finalBuf += txt + ' ';
          // Store against current question using idxRef (always fresh)
          const qi = idxRef.current;
          if (qaRef.current[qi] !== undefined) {
            qaRef.current[qi].answer += txt + ' ';
          }
        } else {
          interim = txt;
        }
      }
      setLiveText(finalBuf + interim);
    };

    sr.onerror = (e: any) => {
      if (e.error !== 'no-speech') console.warn('[SR]', e.error);
    };

    // Chrome stops SR after ~60s — restart automatically while recording
    sr.onend = () => {
      if (recordingRef.current) {
        try { sr.start(); } catch { /* already started */ }
      }
    };

    srRef.current = sr;
    try { sr.start(); setSpeechAvail(true); } catch { setSpeechAvail(false); }
  }, []);

  const stopSR = useCallback(() => {
    try { srRef.current?.abort(); } catch {}
    srRef.current = null;
  }, []);

  // ── Advance question (called by skip button AND auto-timer) ─────────────────
  // useCallback so the exact same reference is used in the interval
  const advanceQ = useCallback((userSkipped: boolean) => {
    const qi = idxRef.current;

    // Finalise current question stats
    if (qaRef.current[qi]) {
      const hasAnswer = qaRef.current[qi].answer.trim().length >= 8;
      qaRef.current[qi].skipped   = userSkipped || !hasAnswer;
      qaRef.current[qi].timeSpent = 60 - qTimerRef.current;
    }

    // Reset live transcript display for next question
    setLiveText('');
    setTick(t => t + 1);   // force badges to re-render

    if (qi < questions.length - 1) {
      const next = qi + 1;
      idxRef.current  = next;
      qTimerRef.current = 60;
      setCurrentIndex(next);
      setQTimeLeft(60);
    }
  }, [questions.length]);

  // ── Global 5-min countdown ───────────────────────────────────────────────────
  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => {
      setTimeLeft(p => {
        if (p <= 1) { stopRecording(); return 0; }
        return p - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [recording]);  // only depends on recording flag

  // ── Per-question 60s countdown ───────────────────────────────────────────────
  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => {
      qTimerRef.current = Math.max(0, qTimerRef.current - 1);
      setQTimeLeft(qTimerRef.current);

      if (qTimerRef.current === 0) {
        advanceQ(false);          // auto-advance when time runs out
        qTimerRef.current = 60;   // reset for next question
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [recording, advanceQ]);

  // ── Start recording ──────────────────────────────────────────────────────────
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // Video preview — muted=true ONLY so you don't hear yourself (feedback echo)
      // The MediaRecorder still records audio from the stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted     = true;
        await videoRef.current.play();
      }

      // Initialise per-question tracking
      qaRef.current     = questions.map(q => ({ question: q, answer: '', skipped: false, timeSpent: 0 }));
      idxRef.current    = 0;
      qTimerRef.current = 60;
      chunksRef.current = [];

      // Pick best MIME that includes Opus audio (required for audio in webm)
      const mime = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=h264,opus',
        'video/webm',
      ].find(m => MediaRecorder.isTypeSupported(m)) ?? '';

      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      mediaRecRef.current = rec;

      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunksRef.current, { type: mime || 'video/webm' });
        await uploadRecording(blob);
      };

      // timeslice=500ms — sends audio chunks every 500ms, reliable across browsers
      rec.start(500);

      recordingRef.current = true;
      setRecording(true);
      setTimeLeft(300);
      setCurrentIndex(0);
      setQTimeLeft(60);
      setLiveText('');
      setStatus('recording');

      startSR();   // start speech recognition AFTER getUserMedia succeeds
    } catch (err: any) {
      const msg =
        err?.name === 'NotAllowedError'
          ? '🔒 Permission denied. Click the camera/mic icon in your browser address bar and allow access, then try again.'
          : err?.name === 'NotFoundError'
          ? '🔌 No camera or microphone found. Please connect a device and refresh.'
          : `❌ Could not start: ${err?.message ?? err}`;
      setStatus('error');
      setStatusMsg(msg);
    }
  };

  // ── Stop recording ───────────────────────────────────────────────────────────
  const stopRecording = useCallback(() => {
    if (!recordingRef.current) return;
    recordingRef.current = false;

    // Mark the last active question before stopping
    const qi = idxRef.current;
    if (qaRef.current[qi]) {
      const hasAnswer = qaRef.current[qi].answer.trim().length >= 8;
      qaRef.current[qi].skipped   = !hasAnswer;
      qaRef.current[qi].timeSpent = 60 - qTimerRef.current;
    }

    stopSR();

    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      mediaRecRef.current.stop();   // triggers onstop → uploadRecording
    }

    setRecording(false);
    setStatus('uploading');
  }, [stopSR]);

  // ── Upload to server ─────────────────────────────────────────────────────────
  const uploadRecording = async (blob: Blob) => {
    try {
      setUploadPct(15);

      const qaData = qaRef.current;

      // Build human-readable structured transcript that the AI prompt will use
      const structuredTranscript = qaData
        .map((qa, i) => {
          const ans   = qa.answer.trim();
          const label = qa.skipped
            ? '⚠️ SKIPPED — no answer given'
            : ans.length === 0
            ? '⚠️ SILENT — candidate did not speak'
            : `✅ Answered (~${ans.split(/\s+/).filter(Boolean).length} words, ${qa.timeSpent}s)`;

          return [
            `--- Question ${i + 1} ---`,
            `Q: ${qa.question}`,
            `Status: ${label}`,
            `Answer: ${ans || '(no speech detected)'}`,
          ].join('\n');
        })
        .join('\n\n');

      setUploadPct(40);

      const form = new FormData();
      form.append('recording', blob, 'recording.webm');
      form.append('transcript', structuredTranscript);
      form.append('questions',  JSON.stringify(qaData.map(q => q.question)));
      form.append('qa_data',    JSON.stringify(qaData));

      setUploadPct(70);
      await api.upload(`/interviews/${interviewId}/recording`, form, token);
      setUploadPct(100);

      setStatus('done');
      onUploaded();
      onUploadComplete?.();
    } catch (err: any) {
      setStatus('error');
      setStatusMsg(err?.message ?? 'Upload failed. Please try again.');
      onUploadError?.(err?.message ?? 'Upload failed');
    }
  };

  // ── Derived display values ───────────────────────────────────────────────────
  const fmt     = (s: number) => `${String(Math.floor(s / 60)).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`;
  const totalPct = ((300 - timeLeft) / 300) * 100;
  const qPct     = ((60 - qTimeLeft) / 60) * 100;
  const curQ     = questions[currentIndex] ?? '';
  const curEntry = qaRef.current[currentIndex];
  const isSilent = recording && curEntry && curEntry.answer.trim().length < 5 && qTimeLeft < 45;

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:16 }}>

      {/* ── Question card ─────────────────────────────────────── */}
      <div style={{
        background: 'rgba(59,130,246,0.06)',
        border: `1px solid ${isSilent ? 'rgba(245,158,11,0.5)' : 'rgba(59,130,246,0.2)'}`,
        borderRadius: 14, padding:'16px 18px', transition:'border-color 0.4s',
      }}>
        {/* Progress dots + timers */}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
          <div style={{ display:'flex', gap:5 }}>
            {questions.map((_, i) => {
              const done    = i < currentIndex;
              const current = i === currentIndex;
              const skipped = done && qaRef.current[i]?.skipped;
              return (
                <div key={i} style={{
                  width:28, height:4, borderRadius:2, transition:'background 0.3s',
                  background: done
                    ? (skipped ? '#EF4444' : '#3B82F6')
                    : current ? '#8B5CF6' : 'rgba(255,255,255,0.1)',
                }} />
              );
            })}
          </div>
          <div style={{ display:'flex', gap:8 }}>
            <span style={{ fontFamily:'monospace', fontSize:12, color: recording ? '#F59E0B' : '#64748B', background:'rgba(0,0,0,0.3)', padding:'3px 10px', borderRadius:6 }}>
              {fmt(timeLeft)}
            </span>
            {recording && (
              <span style={{
                fontFamily:'monospace', fontSize:11,
                color: qTimeLeft <= 15 ? '#EF4444' : '#8B5CF6',
                background:'rgba(0,0,0,0.3)', padding:'3px 8px', borderRadius:6,
              }}>
                {String(qTimeLeft).padStart(2,'0')}s
              </span>
            )}
          </div>
        </div>

        {/* Label row */}
        <div style={{ fontSize:11, color:'#6B7280', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.05em', display:'flex', alignItems:'center', gap:8, marginBottom:6 }}>
          {recording ? `Question ${currentIndex + 1} of ${questions.length}` : 'Questions Preview'}
          {isSilent && (
            <span style={{ fontSize:10, background:'rgba(245,158,11,0.15)', border:'1px solid rgba(245,158,11,0.4)', borderRadius:20, padding:'1px 8px', color:'#FCD34D', textTransform:'none', fontWeight:600 }}>
              🎤 No speech detected — please speak
            </span>
          )}
        </div>

        {/* Question text */}
        <p style={{ fontSize:14, color:'#E2E8F0', lineHeight:1.6, marginBottom: recording ? 10 : 0 }}>
          {questions.length > 0 ? curQ : 'Loading questions…'}
        </p>

        {/* Live speech bubble */}
        {recording && (
          <div style={{
            background:'rgba(0,0,0,0.25)', borderRadius:8, padding:'8px 12px',
            minHeight:38, fontSize:12, lineHeight:1.5,
            color: liveText ? '#A5F3FC' : '#475569',
            fontStyle: liveText ? 'normal' : 'italic',
          }}>
            {liveText
              ? liveText
              : speechAvail
                ? '🎤 Listening… speak now'
                : '🎤 Audio is recording (live preview not available in this browser)'}
          </div>
        )}

        {/* Q-timer bar */}
        {recording && (
          <div style={{ marginTop:10, height:3, borderRadius:2, background:'rgba(255,255,255,0.07)', overflow:'hidden' }}>
            <div style={{
              height:'100%', borderRadius:2,
              background: qTimeLeft <= 15
                ? 'linear-gradient(90deg,#EF4444,#F59E0B)'
                : 'linear-gradient(90deg,#8B5CF6,#3B82F6)',
              width:`${qPct}%`, transition:'width 1s linear',
            }} />
          </div>
        )}
      </div>

      {/* ── Video preview ──────────────────────────────────────── */}
      <div style={{ position:'relative', borderRadius:14, overflow:'hidden', background:'#000', border:'1px solid rgba(255,255,255,0.06)' }}>
        <video
          ref={videoRef}
          style={{ width:'100%', aspectRatio:'16/9', maxHeight:340, objectFit:'cover', display:'block' }}
          playsInline
          muted   /* muted=true prevents echo; recording still has audio */
        />
        <div style={{ position:'absolute', inset:0, background:'linear-gradient(to top,rgba(0,0,0,0.5),transparent 40%)' }} />

        {/* REC badge */}
        {recording && (
          <div style={{ position:'absolute', top:12, left:12, display:'flex', alignItems:'center', gap:8, background:'rgba(0,0,0,0.65)', borderRadius:8, padding:'6px 12px' }}>
            <div style={{ width:8, height:8, borderRadius:'50%', background:'#EF4444', animation:'recPulse 1.5s infinite' }} />
            <span style={{ fontFamily:'monospace', fontSize:13, color:'white', fontWeight:600 }}>REC {fmt(timeLeft)}</span>
          </div>
        )}

        {/* Circular progress */}
        {recording && (
          <div style={{ position:'absolute', bottom:14, right:14 }}>
            <svg width="48" height="48" style={{ transform:'rotate(-90deg)' }}>
              <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="3" />
              <circle cx="24" cy="24" r="20" fill="none" stroke="#3B82F6" strokeWidth="3"
                strokeDasharray={`${2 * Math.PI * 20}`}
                strokeDashoffset={`${2 * Math.PI * 20 * (1 - totalPct / 100)}`}
                strokeLinecap="round" style={{ transition:'stroke-dashoffset 1s linear' }}
              />
            </svg>
          </div>
        )}

        {/* Idle placeholder */}
        {status === 'idle' && (
          <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:8 }}>
            <div style={{ fontSize:32 }}>🎥</div>
            <div style={{ fontSize:12, color:'#475569' }}>Camera will appear here when you start</div>
          </div>
        )}
      </div>

      {/* ── Answered / Skipped badges (live during recording) ─── */}
      {recording && questions.length > 0 && (
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          {questions.map((_, i) => {
            if (i >= currentIndex) return null;   // only show completed questions
            const entry = qaRef.current[i];
            const words = entry?.answer.trim().split(/\s+/).filter(Boolean).length ?? 0;
            const skip  = entry?.skipped ?? true;
            return (
              <div key={`${i}-${tick}`} style={{
                display:'flex', alignItems:'center', gap:5, fontSize:11,
                background: skip ? 'rgba(239,68,68,0.08)' : 'rgba(16,185,129,0.08)',
                border:`1px solid ${skip ? 'rgba(239,68,68,0.25)' : 'rgba(16,185,129,0.25)'}`,
                borderRadius:6, padding:'3px 10px',
              }}>
                <span>{skip ? '⚠️' : '✓'}</span>
                <span style={{ color: skip ? '#FCA5A5' : '#6EE7B7' }}>
                  Q{i+1} {skip ? '— skipped' : `— ${words} word${words !== 1 ? 's' : ''}`}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Controls ───────────────────────────────────────────── */}
      <div style={{ background:'#0d1120', border:'1px solid rgba(255,255,255,0.06)', borderRadius:14, padding:'14px 16px' }}>

        {status === 'idle' && (
          <div style={{ display:'flex', alignItems:'center', gap:14 }}>
            <button className="btn-primary" onClick={startRecording}
              style={{ background:'linear-gradient(135deg,#EF4444,#B91C1C)', flex:1, padding:'12px', gap:10 }}>
              <span style={{ width:9, height:9, borderRadius:'50%', background:'white', display:'inline-block' }} />
              Start 5-Minute Recording
            </button>
            <p style={{ fontSize:11, color:'#64748B', lineHeight:1.6, maxWidth:180 }}>
              🎤 Speak clearly for each question. Skipped questions are flagged in your AI feedback.
            </p>
          </div>
        )}

        {status === 'recording' && (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
              <button onClick={stopRecording} className="btn-ghost"
                style={{ flex:1, padding:'11px', background:'rgba(255,255,255,0.08)', color:'white', borderColor:'rgba(255,255,255,0.2)', minWidth:150 }}>
                ⏹ Stop & Submit
              </button>
              {currentIndex < questions.length - 1 && (
                <button onClick={() => advanceQ(true)} className="btn-ghost"
                  style={{ padding:'11px 18px', color:'#F59E0B', borderColor:'rgba(245,158,11,0.3)', fontSize:13 }}>
                  ⏭ Skip This Question
                </button>
              )}
            </div>
            <div style={{ fontSize:11, color:'#475569', lineHeight:1.6 }}>
              💡 Tip: Answer in STAR format — Situation, Task, Action, Result.
              Skipping a question will be shown in your per-question feedback.
            </div>
          </div>
        )}

        {status === 'uploading' && (
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
              <div style={{ width:16, height:16, border:'2px solid #3B82F6', borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite', flexShrink:0 }} />
              <span style={{ fontSize:13, color:'#94A3B8' }}>Uploading your recording…</span>
            </div>
            <div style={{ height:5, borderRadius:3, background:'rgba(255,255,255,0.07)' }}>
              <div style={{ height:'100%', borderRadius:3, background:'linear-gradient(90deg,#3B82F6,#8B5CF6)', width:`${uploadPct}%`, transition:'width 0.4s ease' }} />
            </div>
          </div>
        )}

        {status === 'done' && (
          <div style={{ display:'flex', alignItems:'center', gap:14 }}>
            <span style={{ fontSize:26 }}>✅</span>
            <div>
              <div style={{ fontSize:14, color:'#10B981', fontWeight:600 }}>Submitted successfully!</div>
              <div style={{ fontSize:12, color:'#64748B', marginTop:3 }}>
                AI is now evaluating each question individually. Check your results in ~30–60 seconds.
              </div>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div>
            <div style={{ fontSize:13, color:'#EF4444', fontWeight:600, marginBottom:6 }}>⚠️ Error</div>
            <div style={{ fontSize:12, color:'#94A3B8', lineHeight:1.7, marginBottom:10 }}>{statusMsg}</div>
            <button className="btn-ghost" onClick={() => { setStatus('idle'); setStatusMsg(''); }}
              style={{ fontSize:12 }}>
              ↩ Try Again
            </button>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin     { from { transform:rotate(0deg) }   to { transform:rotate(360deg) } }
        @keyframes recPulse { 0%,100% { box-shadow:0 0 0 0 rgba(239,68,68,0.7) } 50% { box-shadow:0 0 0 8px rgba(239,68,68,0) } }
      `}</style>
    </div>
  );
};
