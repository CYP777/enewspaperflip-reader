import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { db } from '../db/db.js'
import { demoMode } from '../shared/demo.js'

const DAY_MS = 24 * 60 * 60 * 1000
const SIGNATURE_SECONDS = 5 * 60

export const plans = [
  { id: 'monthly', name: 'รายเดือน', price: 99, days: 30 },
  { id: 'yearly', name: 'รายปี', price: 990, days: 365 },
]

// The mock provider runs in this process, so it can share a secret made at startup.
const demoSecret = randomBytes(32).toString('hex')

// Null when nothing can be charged: no real secret, and not running as a demo.
export function webhookSecret() {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET
  if (secret?.length >= 32) return secret
  return demoMode() ? demoSecret : null
}

// The plan is copied, so later price changes do not alter what was bought.
export function createPayment(userId, plan) {
  const id = randomBytes(16).toString('hex')
  db.prepare(`
    INSERT INTO payments (id, user_id, plan_id, amount, days, status, created_at)
    VALUES (?, ?, ?, ?, ?, 'pending', ?)`).run(id, userId, plan.id, plan.price, plan.days, Date.now())
  return getPayment(id, userId)
}

export function getPayment(id, userId) {
  return db.prepare(`
    SELECT id, plan_id AS planId, amount, days, status FROM payments
    WHERE id = ? AND user_id = ?`).get(id, userId)
}

// --- Webhook ---

const hmac = (time, body, secret) => createHmac('sha256', secret).update(`${time}.`).update(body).digest()

export function signWebhook(body, secret, time = Math.floor(Date.now() / 1000)) {
  return `t=${time},v1=${hmac(time, body, secret).toString('hex')}`
}

export function verifyWebhook(body, header, secret) {
  const [, time, signature] = header?.match(/^t=(\d{1,12}),v1=([0-9a-f]{64})$/) ?? []
  if (!time || Math.abs(Date.now() / 1000 - time) > SIGNATURE_SECONDS) return false
  return timingSafeEqual(Buffer.from(signature, 'hex'), hmac(time, body, secret))
}

// Providers repeat and reorder events, so "paid" is final and grants access exactly once.
// Returns an error message for events that do not match a payment.
export function applyPaymentEvent(event) {
  if (!['payment.succeeded', 'payment.failed'].includes(event?.type)) return null // not for us
  const { paymentId, amount, currency } = event.data ?? {}
  const payment = typeof paymentId === 'string' && db.prepare('SELECT * FROM payments WHERE id = ?').get(paymentId)
  if (!payment) return 'unknown payment'

  if (event.type === 'payment.failed') {
    db.prepare("UPDATE payments SET status = 'failed' WHERE id = ? AND status = 'pending'").run(payment.id)
    return null
  }
  if (amount !== payment.amount || currency !== 'THB') return 'amount does not match'

  db.exec('BEGIN IMMEDIATE')
  try {
    const now = Date.now()
    const { changes } = db.prepare(`
      UPDATE payments SET status = 'paid', paid_at = ? WHERE id = ? AND status <> 'paid'`).run(now, payment.id)
    if (changes === 1) {
      // Paid twice (two tabs): the second period follows the first instead of being lost.
      const { end } = db.prepare('SELECT max(expires_at) AS end FROM subscriptions WHERE user_id = ?').get(payment.user_id)
      const start = Math.max(now, end ?? 0)
      db.prepare('INSERT INTO subscriptions (user_id, plan_id, starts_at, expires_at) VALUES (?, ?, ?, ?)')
        .run(payment.user_id, payment.plan_id, start, start + payment.days * DAY_MS)
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return null
}

// Stands in for the payment provider's server: reports the result to our webhook over HTTP.
export async function sendMockWebhook(webhookUrl, payment, succeeded) {
  const body = JSON.stringify({
    type: succeeded ? 'payment.succeeded' : 'payment.failed',
    data: { paymentId: payment.id, amount: payment.amount, currency: 'THB' },
  })
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Payment-Signature': signWebhook(body, webhookSecret()) },
    body,
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`Payment webhook responded ${res.status}`)
}
