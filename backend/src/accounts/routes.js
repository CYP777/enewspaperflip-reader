import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { db } from '../db/db.js'
import { demoMode } from '../shared/demo.js'
import { text } from '../shared/text.js'
import {
  createPasswordReset, endSession, getUser, hashPassword, requireUser, resetPassword, startSession, verifyPassword,
} from './auth.js'

const router = Router()
export default router

const attemptLimit = () => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'ลองหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่' },
})
const credentialLimit = attemptLimit()
const resetLimit = attemptLimit() // separate, so asking for links does not block signing in

const isPassword = (value) => typeof value === 'string' && value.length >= 8 && value.length <= 128
const isName = (value) => value.length > 0 && value.length <= 80
const NAME_ERROR = 'กรุณากรอกชื่อ ไม่เกิน 80 ตัวอักษร'
const PASSWORD_ERROR = 'รหัสผ่านต้องยาว 8–128 ตัวอักษร'

router.post('/auth/register', credentialLimit, async (req, res) => {
  const name = text(req.body?.name)
  const email = text(req.body?.email).toLowerCase()
  const password = req.body?.password

  if (!isName(name)) return res.status(400).json({ error: NAME_ERROR })
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'รูปแบบอีเมลไม่ถูกต้อง' })
  }
  if (!isPassword(password)) return res.status(400).json({ error: PASSWORD_ERROR })

  const passwordHash = await hashPassword(password)
  const result = db.prepare(`
    INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)
    ON CONFLICT (email) DO NOTHING`).run(name, email, passwordHash, Date.now())
  if (result.changes === 0) {
    return res.status(409).json({ error: 'อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ' })
  }

  endSession(req, res)
  startSession(res, result.lastInsertRowid)
  res.status(201).json({ user: getUser(result.lastInsertRowid) })
})

router.post('/auth/login', credentialLimit, async (req, res) => {
  const email = text(req.body?.email).toLowerCase()
  const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 129) : ''
  const row = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email)

  if (!(await verifyPassword(password, row?.password_hash)) || !row) {
    return res.status(401).json({ error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' })
  }
  endSession(req, res)
  startSession(res, row.id)
  res.json({ user: getUser(row.id) })
})

// Answers the same whether or not the account exists, so it cannot be used to look up members.
router.post('/auth/forgot-password', resetLimit, (req, res) => {
  if (!demoMode()) {
    console.error('No email service is connected (see README)')
    return res.status(503).json({ error: 'ยังส่งอีเมลตั้งรหัสผ่านใหม่ไม่ได้ในขณะนี้' })
  }
  const email = text(req.body?.email).toLowerCase()
  const token = createPasswordReset(email)
  // DEMO: replace with an email. After "#", the token stays out of server logs and Referer headers.
  if (token) {
    console.log(`Password reset for ${email}: ${process.env.SITE_ORIGIN || 'http://localhost:5176'}/reset-password#${token}`)
  }
  res.status(204).end()
})

router.post('/auth/reset-password', resetLimit, async (req, res) => {
  const { token, password } = req.body ?? {}
  if (!isPassword(password)) return res.status(400).json({ error: PASSWORD_ERROR })
  if (typeof token !== 'string' || !(await resetPassword(token, password))) {
    return res.status(400).json({ error: 'ลิงก์นี้หมดอายุหรือถูกใช้ไปแล้ว กรุณาขอลิงก์ใหม่' })
  }
  endSession(req, res)
  res.status(204).end()
})

router.post('/auth/logout', (req, res) => {
  endSession(req, res)
  res.status(204).end()
})

router.get('/auth/me', (req, res) => {
  res.json({ user: req.user })
})

router.post('/auth/profile', requireUser, (req, res) => {
  const name = text(req.body?.name)
  if (!isName(name)) return res.status(400).json({ error: NAME_ERROR })
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id)
  res.json({ user: getUser(req.user.id) })
})
