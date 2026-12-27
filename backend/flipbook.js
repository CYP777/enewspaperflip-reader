import { createHmac } from 'node:crypto'

const TOKEN_SECONDS = 15 * 60
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

// The Flipbook identifies a daily newspaper by date and other documents by code.
export const isFlipbookSlug = (slug) => /^(\d{4}-\d{2}-\d{2}|[a-z]+-\d+)$/.test(slug) && slug.length <= 100

export function flipbookConfig() {
  const { FLIPBOOK_ORIGIN: origin, EMBED_TOKEN_SECRET: secret } = process.env
  return origin && secret?.length >= 32 ? { origin: new URL(origin).origin, secret } : null
}

// HS256 JWT that the Flipbook iframe exchanges for one document. The contract
// (claims, postMessage types) is docs/embed.md in the cypenewsflip repository.
export function signFlipbookToken(user, doc, secret) {
  const exp = Math.floor(Math.min(Date.now() / 1000 + TOKEN_SECONDS, user.subscription.expiresAt / 1000))
  const content = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
    doc,
    sub: String(user.id),
    name: user.email, // hidden watermark, used to trace leaked screenshots
    exp,
  })}`
  return `${content}.${createHmac('sha256', secret).update(content).digest('base64url')}`
}
