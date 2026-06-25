require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const db = require('./db');
const { evaluateAnswers } = require('./llmClient');

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000'], credentials: true }));
app.use(express.json({ limit: '10mb' }));

const uploadDir = path.join(__dirname, 'interview-recordings');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-recording.webm`),
});
const upload = multer({ storage });
app.use('/recordings', express.static(uploadDir));

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: 'Missing token' });
  try {
    req.user = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

// ── Auth ──────────────────────────────────────────────────────────────────────
app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: 'Email and password required' });
  const passwordHash = await bcrypt.hash(password, 10);
  db.run('INSERT INTO users (email, password_hash, credits) VALUES (?, ?, ?)', [email, passwordHash, 5], function (err) {
    if (err) {
      if (err.message.includes('UNIQUE')) return res.status(400).json({ message: 'Email already registered' });
      return res.status(500).json({ message: 'Database error' });
    }
    const token = jwt.sign({ id: this.lastID, email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token });
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: 'Email and password required' });
  db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
    if (err) return res.status(500).json({ message: 'Database error' });
    if (!user) return res.status(400).json({ message: 'Invalid credentials' });
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) return res.status(400).json({ message: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token });
  });
});

app.get('/api/me', authMiddleware, (req, res) => {
  db.get('SELECT id, email, credits, name, college, branch, grad_year, created_at FROM users WHERE id = ?', [req.user.id], (err, user) => {
    if (err) return res.status(500).json({ message: 'Database error' });
    res.json(user);
  });
});

// ── AI Question Generation ─────────────────────────────────────────────────────
app.post('/api/generate-questions', authMiddleware, async (req, res) => {
  const { mode, description } = req.body;
  const apiKey = process.env.ANTHROPIC_API_KEY;

  const defaultQuestions = [
    'Give a crisp self-introduction: who you are, what you study, and what roles you\'re targeting.',
    'Describe your top 2–3 technical strengths with concrete project examples.',
    'Walk me through your best project — problem, your contribution, and a technical challenge you solved.',
    'Explain a data structure or algorithm you\'re confident about and where you applied it.',
    'Tell me about a time you failed or got stuck. What happened and what did you learn?',
  ];

  if (!apiKey) return res.json({ questions: defaultQuestions });

  try {
    const prompt = `Generate exactly 5 unique, specific interview questions for a college student.
Mode: ${mode === 'job_description' ? 'Job description based' : 'Experience/topic based'}
Context: ${description || 'General software engineering'}

Rules:
- Questions must be practical and answerable in 60 seconds each
- Mix self-intro, behavioural, and technical questions
- Tailor to the context provided
- Make questions feel like a real interviewer is asking them
- Return ONLY a JSON array of 5 strings, no extra text

Example format: ["Question 1?", "Question 2?", "Question 3?", "Question 4?", "Question 5?"]`;

    const apiRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-4-20250514', max_tokens: 512, messages: [{ role: 'user', content: prompt }] }),
    });

    const data = await apiRes.json();
    const text = (data.content?.[0]?.text || '').replace(/```json|```/g, '').trim();
    const questions = JSON.parse(text);
    if (Array.isArray(questions) && questions.length >= 5) {
      return res.json({ questions: questions.slice(0, 5) });
    }
  } catch (e) {
    console.warn('[generate-questions] failed:', e.message);
  }

  res.json({ questions: defaultQuestions });
});

// ── Interviews ────────────────────────────────────────────────────────────────
app.post('/api/interviews', authMiddleware, (req, res) => {
  const { mode, title, description, scheduledAt } = req.body;
  db.get('SELECT credits FROM users WHERE id = ?', [req.user.id], (err, user) => {
    if (err) return res.status(500).json({ message: 'Database error' });
    if (!user || user.credits <= 0) return res.status(400).json({ message: 'Not enough coins. Please top up.' });

    db.run(
      'INSERT INTO interviews (user_id, mode, title, description, scheduled_at, status) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, mode, title, description, scheduledAt, 'pending'],
      function (insertErr) {
        if (insertErr) return res.status(500).json({ message: 'Database error' });
        db.run('UPDATE users SET credits = credits - 1 WHERE id = ?', [req.user.id]);
        res.json({ id: this.lastID, status: 'pending' });
      }
    );
  });
});

app.post('/api/interviews/:id/recording', authMiddleware, upload.single('recording'), (req, res) => {
  const interviewId = req.params.id;
  const fileName = req.file?.filename;
  const transcript = req.body.transcript || '';
  const questions  = req.body.questions  || '';
  const qaDataRaw  = req.body.qa_data    || '[]';   // JSON array from Recorder

  if (!fileName) return res.status(400).json({ message: 'Recording file is required' });

  db.get('SELECT * FROM interviews WHERE id = ? AND user_id = ?', [interviewId, req.user.id], async (err, interview) => {
    if (err) return res.status(500).json({ message: 'Database error' });
    if (!interview) return res.status(404).json({ message: 'Interview not found' });

    const publicPath = `/recordings/${fileName}`;
    db.run('UPDATE interviews SET video_path = ?, status = ?, qa_data = ? WHERE id = ?',
      [publicPath, 'processing', qaDataRaw, interviewId],
      async updateErr => {
        if (updateErr) return res.status(500).json({ message: 'Database error' });

        // Fire-and-forget evaluation
        (async () => {
          try {
            const context = `Mode: ${interview.mode}\nTitle: ${interview.title}\nDescription: ${interview.description}`;
            const result = await evaluateAnswers({
              transcript,
              context,
              qaData: qaDataRaw,
            });

            const categoriesJson       = result.categories        ? JSON.stringify(result.categories)        : null;
            const questionFeedbacksJson = result.question_feedbacks ? JSON.stringify(result.question_feedbacks) : null;

            db.run(
              `UPDATE interviews SET
                status = ?, score = ?, strengths = ?, improvements = ?,
                feedback = ?, categories = ?, question_feedbacks = ?
               WHERE id = ?`,
              [
                'completed',
                result.score,
                result.strengths,
                result.improvements,
                result.feedback,
                categoriesJson,
                questionFeedbacksJson,
                interviewId,
              ]
            );
          } catch (e) {
            console.error('Evaluation failed:', e.message);
            db.run('UPDATE interviews SET status = ? WHERE id = ?', ['failed', interviewId]);
          }
        })();

        res.json({ message: 'Recording uploaded. Results will be ready in moments.' });
      }
    );
  });
});

app.get('/api/interviews', authMiddleware, (req, res) => {
  db.all(
    'SELECT id, mode, title, description, scheduled_at, status, score, video_path, created_at FROM interviews WHERE user_id = ? ORDER BY created_at DESC',
    [req.user.id],
    (err, rows) => {
      if (err) return res.status(500).json({ message: 'Database error' });
      res.json(rows);
    }
  );
});

app.get('/api/interviews/:id', authMiddleware, (req, res) => {
  db.get('SELECT * FROM interviews WHERE id = ? AND user_id = ?', [req.params.id, req.user.id], (err, interview) => {
    if (err) return res.status(500).json({ message: 'Database error' });
    if (!interview) return res.status(404).json({ message: 'Not found' });
    if (interview.categories) {
      try { interview.categories = JSON.parse(interview.categories); } catch {}
    }
    if (interview.question_feedbacks) {
      try { interview.question_feedbacks = JSON.parse(interview.question_feedbacks); } catch {}
    }
    if (interview.qa_data) {
      try { interview.qa_data = JSON.parse(interview.qa_data); } catch {}
    }
    res.json(interview);
  });
});

// ── Credits ───────────────────────────────────────────────────────────────────
app.post('/api/credits/purchase', authMiddleware, (req, res) => {
  const { coins, cardName, cardNumber, expiry, cvv } = req.body;
  const amount = Number(coins);
  if (!amount || amount <= 0) return res.status(400).json({ message: 'Enter a valid number of coins' });
  if (!cardName || !cardNumber || !expiry || !cvv) return res.status(400).json({ message: 'All payment fields are required' });

  const normalizedCard = String(cardNumber).replace(/\s+/g, '');
  const normalizedCvv = String(cvv).trim();

  if (normalizedCard === '9999999999999999' && normalizedCvv === '999')
    return res.status(400).json({ message: 'Payment declined. Please check your card details.' });

  if (normalizedCard !== '1111111111111111' || normalizedCvv !== '111')
    return res.status(400).json({ message: 'Demo mode: use test card 1111 1111 1111 1111, CVV 111.' });

  db.run('UPDATE users SET credits = credits + ? WHERE id = ?', [amount, req.user.id], function (err) {
    if (err) return res.status(500).json({ message: 'Database error' });
    db.get('SELECT credits FROM users WHERE id = ?', [req.user.id], (getErr, user) => {
      if (getErr) return res.status(500).json({ message: 'Database error' });
      res.json({ message: `${amount} coins added successfully!`, credits: user.credits });
    });
  });
});

app.post('/api/credits/transfer', authMiddleware, (req, res) => {
  const { toEmail, coins } = req.body;
  const amount = Number(coins);
  if (!toEmail || !amount || amount <= 0) return res.status(400).json({ message: 'Recipient email and a positive coin amount are required' });
  if (toEmail === req.user.email) return res.status(400).json({ message: 'You cannot transfer coins to yourself' });

  db.serialize(() => {
    db.get('SELECT id, credits FROM users WHERE id = ?', [req.user.id], (err, sender) => {
      if (err) return res.status(500).json({ message: 'Database error' });
      if (!sender || sender.credits < amount) return res.status(400).json({ message: 'Not enough coins to transfer' });

      db.get('SELECT id, email FROM users WHERE email = ?', [toEmail], (recErr, recipient) => {
        if (recErr) return res.status(500).json({ message: 'Database error' });
        if (!recipient) return res.status(404).json({ message: 'Recipient not found' });

        db.run('UPDATE users SET credits = credits - ? WHERE id = ?', [amount, sender.id], err1 => {
          if (err1) return res.status(500).json({ message: 'Database error' });
          db.run('UPDATE users SET credits = credits + ? WHERE id = ?', [amount, recipient.id], err2 => {
            if (err2) return res.status(500).json({ message: 'Database error' });
            db.get('SELECT credits FROM users WHERE id = ?', [sender.id], (finalErr, updatedSender) => {
              if (finalErr) return res.status(500).json({ message: 'Database error' });
              res.json({ message: `Transferred ${amount} coin(s) to ${recipient.email}`, credits: updatedSender.credits });
            });
          });
        });
      });
    });
  });
});

// ── Profile ───────────────────────────────────────────────────────────────────
app.get('/api/profile', authMiddleware, (req, res) => {
  db.get('SELECT id, email, name, college, branch, grad_year FROM users WHERE id = ?', [req.user.id], (err, user) => {
    if (err) return res.status(500).json({ message: 'Database error' });
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  });
});

app.post('/api/profile', authMiddleware, (req, res) => {
  const { name, college, branch, gradYear } = req.body;
  db.run('UPDATE users SET name = ?, college = ?, branch = ?, grad_year = ? WHERE id = ?',
    [name || null, college || null, branch || null, gradYear || null, req.user.id],
    function (err) {
      if (err) return res.status(500).json({ message: 'Database error' });
      db.get('SELECT id, email, name, college, branch, grad_year, credits FROM users WHERE id = ?', [req.user.id], (getErr, user) => {
        if (getErr) return res.status(500).json({ message: 'Database error' });
        res.json(user);
      });
    }
  );
});

// ── Leaderboard ───────────────────────────────────────────────────────────────
app.get('/api/leaderboard', authMiddleware, (req, res) => {
  const sql = `
    SELECT u.id, COALESCE(u.name, u.email) as display_name, u.email,
      MAX(COALESCE(i.score, 0)) AS best_score,
      COUNT(i.id) AS attempts,
      ROUND(AVG(i.score), 1) AS avg_score
    FROM users u
    JOIN interviews i ON i.user_id = u.id
    WHERE i.score IS NOT NULL
    GROUP BY u.id
    ORDER BY best_score DESC, attempts DESC, u.created_at ASC
    LIMIT 10`;
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ message: 'Database error' });
    res.json(rows);
  });
});

// ── Stats endpoint ─────────────────────────────────────────────────────────────
app.get('/api/stats', authMiddleware, (req, res) => {
  db.all(
    'SELECT score, created_at, status FROM interviews WHERE user_id = ? ORDER BY created_at ASC',
    [req.user.id],
    (err, rows) => {
      if (err) return res.status(500).json({ message: 'Database error' });
      const completed = rows.filter(r => r.score != null);
      const avgScore = completed.length ? (completed.reduce((s, r) => s + r.score, 0) / completed.length).toFixed(1) : null;
      const bestScore = completed.length ? Math.max(...completed.map(r => r.score)) : null;
      res.json({ total: rows.length, completed: completed.length, avgScore, bestScore, history: completed });
    }
  );
});

app.listen(PORT, () => console.log(`🚀 AI Interview Evaluator running on http://localhost:${PORT}`));
