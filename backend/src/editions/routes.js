import { Router } from 'express'
import { flipbookConfig, getCover, isFlipbookSlug, listEditions, signFlipbookToken } from './flipbook.js'

// E-newspaper, shown in the Flipbook iframe.
const router = Router()
export default router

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

router.get('/editions', requireFlipbook, (req, res) => {
  const { month } = req.query
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).json({ error: 'เดือนไม่ถูกต้อง' })
  }
  return sendEditions(req, res, month, (editions) => ({ editions }))
})

// Recent daily newspapers, newest first, or other documents when there are none.
router.get('/editions/latest', requireFlipbook, (req, res) =>
  sendEditions(req, res, null, (editions) => {
    const daily = editions.filter((e) => e.slug === e.date)
    return { editions: daily.length > 0 ? daily : editions }
  }))

function requireSlug(req, res, next) {
  if (!isFlipbookSlug(req.params.slug)) return res.status(404).json({ error: 'ไม่พบฉบับนี้' })
  next()
}

router.get('/editions/:slug/cover', requireSlug, requireFlipbook, async (req, res) => {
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

router.get('/flipbook/:slug', requireSlug, requireFlipbook, (req, res) => {
  const { origin, secret } = req.flipbook
  res.json({ origin, token: signFlipbookToken(req.user, req.params.slug, secret) })
})
