# 🤖 AI Interview Evaluator

A professional mock interview platform for college placement prep — built with React, Node.js, SQLite, and Claude AI.

---

## ✨ Features

- **AI-Generated Questions** — Claude generates personalized questions from your JD or topics
- **Video Recording** — 5-minute sessions with real-time question display and timers
- **Unique AI Scoring** — Every attempt gets a unique score; no two evaluations are the same
- **Category Breakdown** — Communication, Technical, Confidence, Structure scores per attempt
- **Score Analytics** — Progress charts, averages, and best score tracking
- **Leaderboard** — Top 10 performers with medals and rank display
- **Coin System** — Credits for interviews, purchase & transfer between users
- **Profile** — Personal stats with score trend history

---

## 🛠 Setup

### 1. Install dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 2. Configure environment

Edit `server/.env`:
```
PORT=4000
JWT_SECRET=your-secret-here
ANTHROPIC_API_KEY=your-anthropic-key-here   # Optional but recommended
```

If `ANTHROPIC_API_KEY` is not set, the app falls back to heuristic scoring based on your transcript content (still unique per attempt).

### 3. Run

```bash
# Terminal 1 — Backend
cd server && node index.js

# Terminal 2 — Frontend
cd client && npm run dev
```

App opens at: http://localhost:5173

---

## 🎯 The Score Bug Fix

**Old behavior:** `Math.random()` picked one of 10 hardcoded reviews → same scores appeared repeatedly.

**New behavior:**
1. **With API key** → Claude reads the transcript and gives a genuine, unique evaluation with 4 category scores
2. **Without API key** → Heuristic analyzes transcript length, keyword richness, structure words, and adds a hash-based variation → always unique per attempt

---

## 🃏 Demo Payment

Use test card: `1111 1111 1111 1111` · CVV: `111` · Any future expiry
