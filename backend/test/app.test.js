import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { createServer } from 'node:http'
import { after, before, test } from 'node:test'
import { app } from '../src/app.js'
import { db } from '../src/db/db.js'
import { signWebhook } from '../src/membership/payments.js'

process.env.DEMO_MODE = '1'
process.env.PAYMENT_WEBHOOK_SECRET = 'webhook-secret-'.repeat(3)
process.env.FLIPBOOK_ORIGIN = 'http://flipbook.test'
process.env.EMBED_TOKEN_SECRET = 'test-secret-'.repeat(4)

// Stands in for the cypenewsflip API.
let catalog, catalogRequest, catalogStatus = 200
const editions = [
  { slug: 'magazine-0001', issueDate: '2026-12-20', issueTitle: 'Magazine', coverThumbUrl: 'http://img/2' },
  { slug: '2026-12-17', issueDate: '2026-12-17', issueTitle: null, coverThumbUrl: 'http://img/1' },
  { slug: '6b2ce13c67e24945b0ce9497', issueDate: '2026-12-01', issueTitle: 'No code', coverThumbUrl: 'http://img/0' },
]

let server, base
before(async () => {
  catalog = createServer((req, res) => {
    catalogRequest = req
    if (req.url === '/api/issues/2026-12-17/cover?size=large') return res.writeHead(200).end('cover-bytes')
    if (req.url.includes('/cover?')) return res.writeHead(404).end()
    res.writeHead(catalogStatus, { 'Content-Type': 'application/json' }).end(JSON.stringify(editions))
  }).listen(0)
  await new Promise((resolve) => catalog.once('listening', resolve))
  process.env.FLIPBOOK_API_ORIGIN = `http://localhost:${catalog.address().port}`

  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  base = `http://localhost:${server.address().port}/api`
})
after(() => {
  server.close()
  catalog.close()
})

async function call(path, { body, cookie } = {}) {
  const res = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }) },
    body: body && JSON.stringify(body),
  })
  const cookies = res.headers.getSetCookie()
  return {
    status: res.status,
    data: res.status === 204 ? null : await res.json(),
    setCookie: cookies.at(-1),
    cookie: cookies.at(-1)?.split(';')[0],
  }
}

const account = { name: 'Test', email: 'Reader@Example.com', password: 'correct-horse' }

test('register, paywall, subscribe, expiry, logout', async () => {
  const { articles } = (await call('/articles')).data
  assert.ok(articles.every((a) => !('body' in a)), 'list must not leak article text')
  const path = `/articles/${articles.find((a) => a.premium).id}`

  const anonymous = (await call(path)).data.article
  assert.equal(anonymous.locked, true)
  assert.equal(anonymous.body.length, 1)
  assert.equal((await call('/payments', { body: { planId: 'monthly' } })).status, 401)

  const registered = await call('/auth/register', { body: account })
  assert.equal(registered.status, 201)
  assert.match(registered.setCookie, /HttpOnly/)
  assert.equal(registered.data.user.password_hash, undefined)
  const { cookie } = registered

  assert.equal((await call('/auth/profile', { body: { name: 'New' } })).status, 401)
  assert.equal((await call('/auth/profile', { cookie, body: { name: ' ' } })).status, 400)
  assert.equal((await call('/auth/profile', { cookie, body: { name: 'x'.repeat(81) } })).status, 400)
  const renamed = await call('/auth/profile', { cookie, body: { name: ' New name ', email: 'other@example.com' } })
  assert.equal(renamed.data.user.name, 'New name')
  assert.equal(renamed.data.user.email, 'reader@example.com', 'only the name can change')

  const edition = '/flipbook/2026-12-17'
  assert.equal((await call(edition)).status, 401)
  assert.equal((await call(edition, { cookie })).status, 403)

  assert.equal((await call(path, { cookie })).data.article.locked, true)
  assert.equal((await call('/subscription', { cookie, body: { planId: 'monthly' } })).status, 404)
  assert.equal((await call('/payments', { cookie, body: { planId: 'free' } })).status, 400)
  const { payment } = (await call('/payments', { cookie, body: { planId: 'monthly' } })).data
  assert.equal((await call(edition, { cookie })).status, 403, 'an unpaid order grants nothing')
  const paid = await call(`/payments/${payment.id}/mock`, { cookie, body: { success: true } })
  assert.equal(paid.data.payment.status, 'paid')
  assert.equal((await call('/payments', { cookie, body: { planId: 'yearly' } })).status, 409)

  const unlocked = (await call(path, { cookie })).data.article
  assert.equal(unlocked.locked, false)
  assert.ok(unlocked.body.length > 1)

  assert.equal((await call('/flipbook/not_a_slug', { cookie })).status, 404)
  const { origin, token } = (await call(edition, { cookie })).data
  assert.equal(origin, 'http://flipbook.test')
  const [header, payload, signature] = token.split('.')
  assert.equal(signature, createHmac('sha256', process.env.EMBED_TOKEN_SECRET)
    .update(`${header}.${payload}`).digest('base64url'))
  const claims = JSON.parse(Buffer.from(payload, 'base64url'))
  assert.equal(claims.doc, '2026-12-17')
  assert.equal(claims.sub, String(registered.data.user.id))
  assert.ok(claims.exp > Date.now() / 1000 && claims.exp <= Date.now() / 1000 + 900)

  const listed = (await call('/editions?month=2026-12', { cookie })).data.editions
  assert.deepEqual(listed.map((e) => e.slug), ['magazine-0001', '2026-12-17'])
  assert.equal(catalogRequest.url, '/api/issues/catalog?month=2026-12')
  const catalogClaims = JSON.parse(Buffer.from(catalogRequest.headers.authorization.split('.')[1], 'base64url'))
  assert.equal(catalogClaims.scope, 'catalog')
  const latest = (await call('/editions/latest', { cookie })).data.editions
  assert.deepEqual(latest.map((e) => e.slug), ['2026-12-17'])
  assert.equal((await call('/editions?month=2026-13', { cookie })).status, 400)
  assert.equal((await call('/editions/latest')).status, 401)
  const cover = await fetch(`${base}/editions/2026-12-17/cover`, { headers: { cookie } })
  assert.equal(cover.headers.get('content-type'), 'image/webp')
  assert.equal(await cover.text(), 'cover-bytes')
  assert.equal((await call('/editions/magazine-0001/cover?size=small', { cookie })).status, 404)
  assert.equal(catalogRequest.url, '/api/issues/magazine-0001/cover?size=small')
  assert.equal((await call('/editions/2026-12-17/cover')).status, 401)
  catalogStatus = 500
  assert.equal((await call('/editions/latest', { cookie })).status, 502)
  catalogStatus = 200

  db.prepare('UPDATE subscriptions SET expires_at = ?').run(Date.now() - 1)
  assert.equal((await call(edition, { cookie })).status, 403)
  assert.equal((await call('/editions/latest', { cookie })).status, 403)
  assert.equal((await call('/editions/2026-12-17/cover', { cookie })).status, 403)
  assert.equal((await call(path, { cookie })).data.article.locked, true)

  assert.equal((await call('/auth/logout', { cookie, body: {} })).status, 204)
  assert.equal((await call('/auth/me', { cookie })).data.user, null)
})

test('rejects bad credentials, duplicates and malformed input', async () => {
  assert.equal((await call('/auth/register', { body: account })).status, 409)
  assert.equal((await call('/auth/register', { body: { ...account, email: 'x' } })).status, 400)
  assert.equal((await call('/auth/register', { body: { ...account, password: 'short' } })).status, 400)
  assert.equal((await call('/auth/login', { body: { ...account, password: 'wrong-pass' } })).status, 401)
  assert.equal((await call('/auth/login', { body: { email: {}, password: [] } })).status, 401)
  assert.equal((await call('/auth/login', { body: account })).status, 200)
  assert.equal((await call('/articles/999999')).status, 404)
  assert.equal((await call('/articles/abc')).status, 404)
})

test('payment webhook: signature, amount, failure and repeated events', async () => {
  const { cookie, data } = await call('/auth/register', { body: { ...account, email: 'payer@example.com' } })
  const other = (await call('/auth/register', { body: { ...account, email: 'other@example.com' } })).cookie
  const order = async () => (await call('/payments', { cookie, body: { planId: 'monthly' } })).data.payment
  const status = async (id) => (await call(`/payments/${id}`, { cookie })).data.payment.status
  const subscription = async () => (await call('/auth/me', { cookie })).data.user.subscription
  const event = (id, changes) =>
    ({ type: 'payment.succeeded', data: { paymentId: id, amount: 99, currency: 'THB', ...changes } })
  const deliver = async (body, signature) => {
    const text = JSON.stringify(body)
    const res = await fetch(`${base}/payments/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Payment-Signature': signature ?? signWebhook(text, process.env.PAYMENT_WEBHOOK_SECRET),
      },
      body: text,
    })
    return res.status
  }

  const first = await order()
  const paid = event(first.id)
  const old = Math.floor(Date.now() / 1000) - 600
  assert.equal((await call('/payments/webhook', { cookie, body: paid })).status, 400)
  assert.equal(await deliver(paid, signWebhook(JSON.stringify(paid), 'wrong')), 400)
  assert.equal(await deliver(paid, signWebhook(JSON.stringify(paid), process.env.PAYMENT_WEBHOOK_SECRET, old)), 400)
  assert.equal(await deliver(event(first.id, { amount: 1 })), 422)
  assert.equal(await deliver(event('missing')), 422)
  assert.equal(await deliver({ type: 'customer.created' }), 200)
  assert.equal(await status(first.id), 'pending')
  assert.equal(await subscription(), null)

  assert.equal((await call(`/payments/${first.id}`, { cookie: other })).status, 404)
  assert.equal((await call(`/payments/${first.id}/mock`, { cookie: other, body: { success: true } })).status, 404)

  const declined = await order()
  const failed = await call(`/payments/${declined.id}/mock`, { cookie, body: { success: false } })
  assert.equal(failed.data.payment.status, 'failed')
  assert.equal(await subscription(), null)

  const second = await order()
  assert.equal(await deliver(paid), 200)
  const { expiresAt } = await subscription()
  assert.equal(await deliver(paid), 200)
  assert.equal(await deliver({ ...paid, type: 'payment.failed' }), 200)
  assert.equal(await status(first.id), 'paid')
  assert.equal((await subscription()).expiresAt, expiresAt, 'repeated events add no time')

  assert.equal(await deliver(event(second.id)), 200)
  assert.equal((await subscription()).expiresAt, expiresAt + 30 * 24 * 60 * 60 * 1000, 'a second purchase extends')
  assert.equal(db.prepare('SELECT count(*) AS n FROM subscriptions WHERE user_id = ?').get(data.user.id).n, 2)
})

test('password reset: one-time link, expiry, signs out everywhere', async (t) => {
  const email = 'forgetful@example.com'
  const { cookie } = await call('/auth/register', { body: { ...account, email } })
  const log = t.mock.method(console, 'log', () => {})
  const request = (address) => call('/auth/forgot-password', { body: { email: address } })
  const token = () => log.mock.calls.at(-1).arguments[0].split('#')[1]
  const reset = (value, password) => call('/auth/reset-password', { body: { token: value, password } })

  assert.equal((await request('nobody@example.com')).status, 204)
  assert.equal(log.mock.callCount(), 0)
  assert.equal((await request(email)).status, 204)
  assert.equal((await request(email)).status, 204)
  assert.equal(log.mock.callCount(), 1, 'no second link within a minute')
  const link = token()

  assert.equal((await reset(link, 'short')).status, 400)
  assert.equal((await reset('wrong', 'new-password')).status, 400)
  assert.equal((await reset(link, 'new-password')).status, 204)
  assert.equal((await reset(link, 'other-password')).status, 400)
  assert.equal((await call('/auth/me', { cookie })).data.user, null)
  assert.equal((await call('/auth/login', { body: { email, password: account.password } })).status, 401)
  assert.equal((await call('/auth/login', { body: { email, password: 'new-password' } })).status, 200)

  await request(email)
  db.prepare('UPDATE password_resets SET expires_at = ?').run(Date.now() - 1)
  assert.equal((await reset(token(), 'late-password')).status, 400)
})

test('without demo mode nothing is sold, logged or mocked', async (t) => {
  const { cookie } = await call('/auth/login', { body: account })
  const { payment } = (await call('/payments', { cookie, body: { planId: 'monthly' } })).data
  t.mock.method(console, 'error', () => {})
  process.env.DEMO_MODE = ''
  try {
    assert.equal((await call('/payments', { cookie, body: { planId: 'monthly' } })).status, 503)
    assert.equal((await call(`/payments/${payment.id}/mock`, { cookie, body: { success: true } })).status, 404)
    assert.equal((await call('/auth/forgot-password', { body: { email: 'reader@example.com' } })).status, 503)
  } finally {
    process.env.DEMO_MODE = '1'
  }
})
