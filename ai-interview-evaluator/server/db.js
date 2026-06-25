const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dbPath = process.env.DATABASE_URL || path.join(__dirname, 'database.sqlite');

const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      credits INTEGER DEFAULT 3,
      name TEXT,
      college TEXT,
      branch TEXT,
      grad_year INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Best-effort schema upgrades for existing databases
  db.run('ALTER TABLE users ADD COLUMN name TEXT', err => {
    if (err && !String(err.message).includes('duplicate column name')) {
      console.warn('Could not add name column:', err.message);
    }
  });
  db.run('ALTER TABLE users ADD COLUMN college TEXT', err => {
    if (err && !String(err.message).includes('duplicate column name')) {
      console.warn('Could not add college column:', err.message);
    }
  });
  db.run('ALTER TABLE users ADD COLUMN branch TEXT', err => {
    if (err && !String(err.message).includes('duplicate column name')) {
      console.warn('Could not add branch column:', err.message);
    }
  });
  db.run('ALTER TABLE users ADD COLUMN grad_year INTEGER', err => {
    if (err && !String(err.message).includes('duplicate column name')) {
      console.warn('Could not add grad_year column:', err.message);
    }
  });

  db.run(`
    CREATE TABLE IF NOT EXISTS interviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      mode TEXT, -- 'experience' | 'job_description'
      title TEXT,
      description TEXT,
      scheduled_at DATETIME,
      video_path TEXT,
      status TEXT DEFAULT 'pending', -- 'pending' | 'processing' | 'completed' | 'failed'
      score INTEGER,
      strengths TEXT,
      improvements TEXT,
      feedback TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);
});

// Migrations for newer columns
['categories TEXT', 'question_feedbacks TEXT', 'qa_data TEXT'].forEach(col => {
  db.run(`ALTER TABLE interviews ADD COLUMN ${col}`, err => {
    if (err && !String(err.message).includes('duplicate column name')) {
      console.warn(`Could not add column ${col}:`, err.message);
    }
  });
});

module.exports = db;


