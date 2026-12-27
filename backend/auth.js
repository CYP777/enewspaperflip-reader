import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { db } from './db.js'

const scryptAsync = promisify(scrypt)
const COOKIE = 'session'
const SESSION_MS = 30 * 24 * 60 * 60 * 1000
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
