import express from 'express'
import { rateLimit } from 'express-rate-limit'
import {
  createPasswordReset, endSession, getUser, hashPassword, loadUser, resetPassword, startSession, verifyPassword,
} from './auth.js'
import { db } from './db.js'
import { demoMode } from './demo.js'
import { flipbookConfig, getCover, isFlipbookSlug, listEditions, signFlipbookToken } from './flipbook.js'
import {
  applyPaymentEvent, createPayment, getPayment, plans, sendMockWebhook, verifyWebhook, webhookSecret,
} from './payments.js'

const summaryColumns = `id, category, title, summary, image, image_alt AS imageAlt,
  premium, views, published_at AS publishedAt`
const toArticle = (row) => ({ ...row, premium: row.premium === 1 })

export const app = express()

// Number of proxies in front of this server, so login limits count each visitor's own IP.
app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0)

app.use('/api', (req, res, next) => {
  // Responses depend on who is signed in, so shared caches must not keep them.
  res.set('Cache-Control', 'private, no-cache')
  next()
})

// Called by the payment provider. The signature covers the exact bytes, so this runs before JSON parsing.
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const secret = webhookSecret()
  if (!secret) return res.status(503).json({ error: 'webhook is not configured' })
  if (!Buffer.isBuffer(req.body) || !verifyWebhook(req.body, req.get('Payment-Signature'), secret)) {
    return res.status(400).json({ error: 'invalid signature' })
  }
  let event
  try {
    event = JSON.parse(req.body)
  } catch {
    return res.status(400).json({ error: 'invalid JSON' })
  }
  const error = applyPaymentEvent(event)
  if (error) {
    console.error(`Payment webhook rejected: ${error}`)
    return res.status(422).json({ error })
  }
  res.json({ received: true })
})

app.use(express.json())
app.use('/api', loadUser)

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
})

// --- Accounts ---

const attemptLimit = () => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'ลองหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่' },
})
const credentialLimit = attemptLimit()
const resetLimit = attemptLimit() // separate, so asking for links does not block signing in

const text = (value) => (typeof value === 'string' ? value.trim() : '')
const isPassword = (value) => typeof value === 'string' && value.length >= 8 && value.length <= 128
const PASSWORD_ERROR = 'รหัสผ่านต้องยาว 8–128 ตัวอักษร'

app.post('/api/auth/register', credentialLimit, async (req, res) => {
  const name = text(req.body?.name)
  const email = text(req.body?.email).toLowerCase()
  const password = req.body?.password

  if (!name || name.length > 80) {
    return res.status(400).json({ error: 'กรุณากรอกชื่อ ไม่เกิน 80 ตัวอักษร' })
  }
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

app.post('/api/auth/login', credentialLimit, async (req, res) => {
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
app.post('/api/auth/forgot-password', resetLimit, (req, res) => {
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

app.post('/api/auth/reset-password', resetLimit, async (req, res) => {
  const { token, password } = req.body ?? {}
  if (!isPassword(password)) return res.status(400).json({ error: PASSWORD_ERROR })
  if (typeof token !== 'string' || !(await resetPassword(token, password))) {
    return res.status(400).json({ error: 'ลิงก์นี้หมดอายุหรือถูกใช้ไปแล้ว กรุณาขอลิงก์ใหม่' })
  }
  endSession(req, res)
  res.status(204).end()
})

app.post('/api/auth/logout', (req, res) => {
  endSession(req, res)
  res.status(204).end()
})

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.user })
})

// --- Subscription ---

app.get('/api/plans', (req, res) => {
  res.json({ plans })
})

function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' })
  next()
}

// Access is granted only by the webhook above, never by a request from the browser.
app.post('/api/payments', requireUser, (req, res) => {
  if (req.user.subscription) return res.status(409).json({ error: 'คุณเป็นสมาชิกอยู่แล้ว' })
  const plan = plans.find((p) => p.id === req.body?.planId)
  if (!plan) return res.status(400).json({ error: 'ไม่พบแพ็กเกจที่เลือก' })
  if (!demoMode()) {
    console.error('No payment provider is connected (see README)')
    return res.status(503).json({ error: 'ยังไม่เปิดรับชำระเงินในขณะนี้' })
  }
  res.status(201).json({ payment: createPayment(req.user.id, plan) })
})

function requirePayment(req, res, next) {
  req.payment = getPayment(req.params.id, req.user.id)
  if (!req.payment) return res.status(404).json({ error: 'ไม่พบรายการชำระเงินนี้' })
  next()
}

app.get('/api/payments/:id', requireUser, requirePayment, (req, res) => {
  res.json({ payment: req.payment })
})

// The buttons on the mock provider's page.
app.post('/api/payments/:id/mock', requireUser, requirePayment, async (req, res) => {
  if (!demoMode()) return res.status(404).json({ error: 'ไม่พบข้อมูลที่ร้องขอ' })
  if (req.payment.status !== 'pending') return res.status(409).json({ error: 'รายการนี้ดำเนินการไปแล้ว' })
  if (typeof req.body?.success !== 'boolean') return res.status(400).json({ error: 'คำขอไม่ถูกต้อง' })
  await sendMockWebhook(`http://localhost:${req.socket.localPort}/api/payments/webhook`, req.payment, req.body.success)
  res.json({ payment: getPayment(req.payment.id, req.user.id) })
})

// --- News ---

app.get('/api/articles', (req, res) => {
  const category = text(req.query.category)
  const rows = db.prepare(`
    SELECT ${summaryColumns} FROM articles
    WHERE ? = '' OR category = ?
    ORDER BY published_at DESC LIMIT 60`).all(category, category)
  res.json({ articles: rows.map(toArticle) })
})

app.get('/api/articles/:id', (req, res) => {
  const row = db.prepare(`
    UPDATE articles SET views = views + 1 WHERE id = ?
    RETURNING ${summaryColumns}, body`).get(req.params.id)
  if (!row) return res.status(404).json({ error: 'ไม่พบข่าวนี้' })

  const article = toArticle(row)
  const paragraphs = row.body.split('\n\n')
  const locked = article.premium && !req.user?.subscription
  res.json({ article: { ...article, locked, body: locked ? paragraphs.slice(0, 1) : paragraphs } })
})

// --- E-newspaper (Flipbook iframe) ---

function requireFlipbook(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' })
  if (!req.user.subscription) return res.status(403).json({ error: 'เฉพาะสมาชิกเท่านั้น' })

  req.flipbook = flipbookConfig()
  if (!req.flipbook) {
    console.error('Set FLIPBOOK_ORIGIN and EMBED_TOKEN_SECRET (32+ characters) in backend/.env')
    return res.status(503).json({ error: 'ยังเปิดอ่านฉบับพิมพ์ไม่ได้ในขณะนี้' })
  }
  res.set('Cache-Control', 'no-store')
  next()
}

async function sendEditions(req, res, month, toBody) {
  let editions
  try {
    editions = await listEditions(req.flipbook, month)
  } catch (error) {
    console.error(error)
    return res.status(502).json({ error: 'โหลดรายการฉบับไม่สำเร็จ' })
  }
  res.json(toBody(editions))
}

app.get('/api/editions', requireFlipbook, (req, res) => {
  const { month } = req.query
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).json({ error: 'เดือนไม่ถูกต้อง' })
  }
  return sendEditions(req, res, month, (editions) => ({ editions }))
})

// Recent daily newspapers, newest first, or other documents when there are none.
app.get('/api/editions/latest', requireFlipbook, (req, res) =>
  sendEditions(req, res, null, (editions) => {
    const daily = editions.filter((e) => e.slug === e.date)
    return { editions: daily.length > 0 ? daily : editions }
  }))

function requireSlug(req, res, next) {
  if (!isFlipbookSlug(req.params.slug)) return res.status(404).json({ error: 'ไม่พบฉบับนี้' })
  next()
}

app.get('/api/editions/:slug/cover', requireSlug, requireFlipbook, async (req, res) => {
  let cover
  try {
    cover = await getCover(req.flipbook, req.params.slug, req.query.size === 'small' ? 'small' : 'large')
  } catch (error) {
    console.error(error)
    return res.status(502).json({ error: 'โหลดภาพปกไม่สำเร็จ' })
  }
  if (!cover) return res.status(404).json({ error: 'ไม่พบภาพปก' })
  res.set('Cache-Control', 'private, max-age=300').type('webp').send(cover)
})

app.get('/api/flipbook/:slug', requireSlug, requireFlipbook, (req, res) => {
  const { origin, secret } = req.flipbook
  res.json({ origin, token: signFlipbookToken(req.user, req.params.slug, secret) })
})

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'ไม่พบข้อมูลที่ร้องขอ' })
})

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  const status = error.status ?? 500
  if (status >= 500) console.error(error)
  res.status(status).json({ error: status >= 500 ? 'ระบบขัดข้อง กรุณาลองใหม่' : 'คำขอไม่ถูกต้อง' })
})
