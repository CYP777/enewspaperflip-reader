import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { sampleArticles } from './sample-articles.js'

const path = process.env.DB_PATH || fileURLToPath(new URL('../../data/news.db', import.meta.url))
if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })

export const db = new DatabaseSync(path)

// All timestamps are Unix milliseconds.
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  ) STRICT;

  -- amount is in baht
  CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id TEXT NOT NULL,
    amount INTEGER NOT NULL,
    days INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'failed')),
    created_at INTEGER NOT NULL,
    paid_at INTEGER
  ) STRICT;

  CREATE TABLE IF NOT EXISTS subscriptions (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id TEXT NOT NULL,
    starts_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS subscriptions_user ON subscriptions(user_id, expires_at);

  CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    body TEXT NOT NULL,
    image TEXT NOT NULL,
    image_alt TEXT NOT NULL,
    premium INTEGER NOT NULL DEFAULT 0,
    views INTEGER NOT NULL DEFAULT 0,
    published_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS articles_latest ON articles(category, published_at);
`)

if (db.prepare('SELECT count(*) AS n FROM articles').get().n === 0) {
  const insert = db.prepare(`
    INSERT INTO articles (category, title, summary, body, image, image_alt, premium, published_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
  const now = Date.now()
  sampleArticles.forEach((a, i) => {
    insert.run(
      a.category, a.title, a.summary, a.body.join('\n\n'), a.image, a.imageAlt,
      a.premium ? 1 : 0, now - (i * 95 + 12) * 60_000,
    )
  })
}
