import express, { Router } from 'express'
import { requireUser } from '../accounts/auth.js'
import { demoMode } from '../shared/demo.js'
import {
  applyPaymentEvent, createPayment, getPayment, plans, sendMockWebhook, verifyWebhook, webhookSecret,
} from './payments.js'

// Called by the payment provider. The signature covers the exact bytes, so app.js mounts this before JSON parsing.
export const webhookRouter = Router()
webhookRouter.post('/payments/webhook', express.raw({ type: 'application/json' }), (req, res) => {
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

const router = Router()
export default router

router.get('/plans', (req, res) => {
  res.json({ plans })
})

// Access is granted only by the webhook above, never by a request from the browser.
router.post('/payments', requireUser, (req, res) => {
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

router.get('/payments/:id', requireUser, requirePayment, (req, res) => {
  res.json({ payment: req.payment })
})

// The buttons on the mock provider's page.
router.post('/payments/:id/mock', requireUser, requirePayment, async (req, res) => {
  if (!demoMode()) return res.status(404).json({ error: 'ไม่พบข้อมูลที่ร้องขอ' })
  if (req.payment.status !== 'pending') return res.status(409).json({ error: 'รายการนี้ดำเนินการไปแล้ว' })
  if (typeof req.body?.success !== 'boolean') return res.status(400).json({ error: 'คำขอไม่ถูกต้อง' })
  await sendMockWebhook(`http://localhost:${req.socket.localPort}/api/payments/webhook`, req.payment, req.body.success)
  res.json({ payment: getPayment(req.payment.id, req.user.id) })
})
