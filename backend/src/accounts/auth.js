import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { db } from '../db/db.js'

const scryptAsync = promisify(scrypt)
const COOKIE = 'session'
const SESSION_MS = 30 * 24 * 60 * 60 * 1000
const RESET_MS = 30 * 60 * 1000
const RESET_REPEAT_MS = 60 * 1000
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
}

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const key = await scryptAsync(password, salt, 64)
  return `${salt.toString('hex')}:${key.toString('hex')}`
}

// Compared against when the email is unknown, so both cases take the same time.
const unknownUserHash = await hashPassword(randomBytes(16).toString('hex'))

export async function verifyPassword(password, stored = unknownUserHash) {
  const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'hex'))
  return timingSafeEqual(await scryptAsync(password, salt, 64), key)
}

// Only the hash is stored: a leaked database does not hand out live sessions.
const hashToken = (token) => createHash('sha256').update(token).digest('hex')

function readToken(req) {
  return req.headers.cookie?.match(/(?:^|;\s*)session=([\w-]+)/)?.[1]
}

export function startSession(res, userId) {
  const now = Date.now()
  const token = randomBytes(32).toString('base64url')
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hashToken(token), userId, now + SESSION_MS)
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: SESSION_MS })
}

export function endSession(req, res) {
  const token = readToken(req)
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
  res.clearCookie(COOKIE, cookieOptions)
}

// Returns a one-time token, or null when the email is unknown or was sent one a moment ago.
export function createPasswordReset(email) {
  const now = Date.now()
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email)
  if (!user) return null
  const token = randomBytes(32).toString('base64url')
  const { changes } = db.prepare(`
    INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)
    ON CONFLICT (user_id) DO UPDATE SET token_hash = excluded.token_hash, expires_at = excluded.expires_at
    WHERE expires_at < ?`).run(hashToken(token), user.id, now + RESET_MS, now + RESET_MS - RESET_REPEAT_MS)
  return changes === 1 ? token : null
}

// Uses up the token and signs the account out everywhere. False when the token is not valid.
export async function resetPassword(token, password) {
  const passwordHash = await hashPassword(password)
  db.exec('BEGIN IMMEDIATE')
  try {
    const reset = db.prepare('DELETE FROM password_resets WHERE token_hash = ? RETURNING user_id, expires_at')
      .get(hashToken(token))
    const valid = reset !== undefined && reset.expires_at > Date.now()
    if (valid) {
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, reset.user_id)
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(reset.user_id)
    }
    db.exec('COMMIT')
    return valid
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function getUser(id) {
  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(id)
  const subscription = db.prepare(`
    SELECT plan_id AS planId, expires_at AS expiresAt FROM subscriptions
    WHERE user_id = ? AND expires_at > ? ORDER BY expires_at DESC LIMIT 1`).get(id, Date.now())
  return { ...user, subscription: subscription ?? null }
}

export function loadUser(req, res, next) {
  const token = readToken(req)
  const session = token && db.prepare(
    'SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?',
  ).get(hashToken(token), Date.now())
  req.user = session ? getUser(session.user_id) : null
  next()
}

export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' })
  next()
}
