import express from 'express'
import { loadUser } from './accounts/auth.js'
import accounts from './accounts/routes.js'
import editions from './editions/routes.js'
import membership, { webhookRouter } from './membership/routes.js'
import news from './news/routes.js'

export const app = express()

// Number of proxies in front of this server, so login limits count each visitor's own IP.
app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0)

app.use('/api', (req, res, next) => {
  // Responses depend on who is signed in, so shared caches must not keep them.
  res.set('Cache-Control', 'private, no-cache')
  next()
})

// Before express.json(): the webhook signature covers the raw body.
app.use('/api', webhookRouter)

app.use(express.json())
app.use('/api', loadUser)

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
})

app.use('/api', accounts, membership, news, editions)

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'ไม่พบข้อมูลที่ร้องขอ' })
})

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  const status = error.status ?? 500
  if (status >= 500) console.error(error)
  res.status(status).json({ error: status >= 500 ? 'ระบบขัดข้อง กรุณาลองใหม่' : 'คำขอไม่ถูกต้อง' })
})
