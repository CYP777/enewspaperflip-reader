import { Router } from 'express'
import { db } from '../db/db.js'
import { text } from '../shared/text.js'

const summaryColumns = `id, category, title, summary, image, image_alt AS imageAlt,
  premium, views, published_at AS publishedAt`
const toArticle = (row) => ({ ...row, premium: row.premium === 1 })

const router = Router()
export default router

router.get('/articles', (req, res) => {
  const category = text(req.query.category)
  const rows = db.prepare(`
    SELECT ${summaryColumns} FROM articles
    WHERE ? = '' OR category = ?
    ORDER BY published_at DESC LIMIT 60`).all(category, category)
  res.json({ articles: rows.map(toArticle) })
})

router.get('/articles/:id', (req, res) => {
  const row = db.prepare(`
    UPDATE articles SET views = views + 1 WHERE id = ?
    RETURNING ${summaryColumns}, body`).get(req.params.id)
  if (!row) return res.status(404).json({ error: 'ไม่พบข่าวนี้' })

  const article = toArticle(row)
  const paragraphs = row.body.split('\n\n')
  const locked = article.premium && !req.user?.subscription
  res.json({ article: { ...article, locked, body: locked ? paragraphs.slice(0, 1) : paragraphs } })
})
