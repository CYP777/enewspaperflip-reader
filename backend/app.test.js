import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { after, before, test } from 'node:test'
import { app } from './app.js'
import { db } from './db.js'

process.env.FLIPBOOK_ORIGIN = 'http://flipbook.test'
process.env.EMBED_TOKEN_SECRET = 'test-secret-'.repeat(4)

let server, base
before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  base = `http://localhost:${server.address().port}/api`
})
after(() => server.close())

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
  assert.equal((await call('/subscription', { body: { planId: 'monthly' } })).status, 401)

  const registered = await call('/auth/register', { body: account })
  assert.equal(registered.status, 201)
  assert.match(registered.setCookie, /HttpOnly/)
  assert.equal(registered.data.user.password_hash, undefined)
  const { cookie } = registered

  const edition = '/flipbook/2026-12-17'
  assert.equal((await call(edition)).status, 401)
  assert.equal((await call(edition, { cookie })).status, 403)

  assert.equal((await call(path, { cookie })).data.article.locked, true)
  assert.equal((await call('/subscription', { cookie, body: { planId: 'free' } })).status, 400)
  assert.equal((await call('/subscription', { cookie, body: { planId: 'monthly' } })).status, 201)
  assert.equal((await call('/subscription', { cookie, body: { planId: 'yearly' } })).status, 409)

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

  db.prepare('UPDATE subscriptions SET expires_at = ?').run(Date.now() - 1)
  assert.equal((await call(edition, { cookie })).status, 403)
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
