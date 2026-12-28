import { createHmac } from 'node:crypto'

const TOKEN_SECONDS = 15 * 60
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

// The Flipbook identifies a daily newspaper by date and other documents by code.
export const isFlipbookSlug = (slug) => /^(\d{4}-\d{2}-\d{2}|[a-z]+-\d+)$/.test(slug) && slug.length <= 100

export function flipbookConfig() {
  const { FLIPBOOK_ORIGIN: origin, FLIPBOOK_API_ORIGIN: api, EMBED_TOKEN_SECRET: secret } = process.env
  if (!origin || !(secret?.length >= 32)) return null
  return { origin: new URL(origin).origin, api: new URL(api || origin).origin, secret }
}

const sign = (claims, secret) => {
  const content = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}`
  return `${content}.${createHmac('sha256', secret).update(content).digest('base64url')}`
}

// The catalog token stays on this server and cannot open pages.
function fetchIssues({ api, secret }, path) {
  const token = sign({ scope: 'catalog', exp: Math.floor(Date.now() / 1000) + 60 }, secret)
  return fetch(`${api}/api/issues/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  })
}

// Published editions, newest first.
export async function listEditions(config, month) {
  const res = await fetchIssues(config, month ? `catalog?month=${month}` : 'catalog')
  if (!res.ok) throw new Error(`Flipbook catalog responded ${res.status}`)
  // Documents without a date or code cannot be opened at /read/<slug>.
  return (await res.json())
    .filter((e) => isFlipbookSlug(e.slug))
    .map((e) => ({ slug: e.slug, date: e.issueDate, title: e.issueTitle, cover: e.coverThumbUrl }))
}

// Sharp cover (WebP), or null when the edition has none to show.
export async function getCover(config, slug, size) {
  const res = await fetchIssues(config, `${slug}/cover?size=${size}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Flipbook cover responded ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

// HS256 JWT that the Flipbook iframe exchanges for one document. The contract
// (claims, postMessage types) is docs/embed.md in the cypenewsflip repository.
export function signFlipbookToken(user, doc, secret) {
  const exp = Math.floor(Math.min(Date.now() / 1000 + TOKEN_SECONDS, user.subscription.expiresAt / 1000))
  return sign({
    doc,
    sub: String(user.id),
    name: user.email, // hidden watermark, used to trace leaked screenshots
    exp,
  }, secret)
}
