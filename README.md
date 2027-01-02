# enewspaperflip-reader

- `frontend/` – React + Vite (JavaScript)
- `backend/` – Node.js + Express (JavaScript)

## Structure

Both sides are split into the same four areas:

| Area | Covers | Backend | Frontend |
| --- | --- | --- | --- |
| `accounts` | sign-up, login, password reset | `backend/src/accounts/` | `frontend/src/pages/accounts/` |
| `membership` | plans, payments, webhook | `backend/src/membership/` | `frontend/src/pages/membership/` |
| `news` | articles on the site | `backend/src/news/` | `frontend/src/pages/news/` |
| `editions` | printed editions, Flipbook | `backend/src/editions/` | `frontend/src/pages/editions/` |

In the backend, each area's `routes.js` holds its API endpoints and `src/app.js` puts them together.

Shared code:

- `backend/src/db/` – database schema and sample stories
- `backend/src/shared/` – small helpers
- `backend/test/` – API tests
- `frontend/src/components/` – parts used by several pages
- `frontend/src/lib/` – API client, categories and date formats

## Install

```sh
npm install --prefix backend
npm install --prefix frontend
```

## Run (in two terminals)

```sh
npm run dev --prefix backend    # http://localhost:3000
npm run dev --prefix frontend   # http://localhost:5176
```

The Vite dev server forwards `/api` requests to the backend.

## Data and accounts

- Needs Node.js 24+ (uses the built-in `node:sqlite`).
- The database is created at `backend/data/news.db` on first run, filled with the fictional
  stories in `backend/src/db/sample-articles.js`. Set `DB_PATH` to store it elsewhere.
- Behind a reverse proxy, set `TRUST_PROXY` to the number of proxies. Otherwise all visitors share
  one login limit.
- Set `NODE_ENV=production` behind HTTPS so the session cookie is marked `Secure`.

## Payments and password reset

`npm run dev` sets `DEMO_MODE=1`, which turns on two stand-ins. `npm start` does not, so on a real
server both features answer 503 until a real service is connected.

- **Payment:** `/newspaper` creates a pending payment, and `/pay/<id>` is a mock provider page with
  "succeed" and "fail" buttons. The result arrives at `POST /api/payments/webhook`, the only place that
  grants a subscription. The webhook needs the header `Payment-Signature: t=<unix seconds>,v1=<hex>`,
  an HMAC-SHA256 of `<t>.<raw body>` with `PAYMENT_WEBHOOK_SECRET`. To connect a real provider,
  adapt `backend/src/membership/payments.js` to its checkout and signature format.
- **Password reset:** the link (valid once, for 30 minutes) is printed in the backend log instead of
  being emailed. To send email, replace the `console.log` in
  `POST /api/auth/forgot-password` (`backend/src/accounts/routes.js`).

## Reading page (`/read/<slug>`)

Embeds the Flipbook from the `cypenewsflip` project, following its `docs/embed.md`. `<slug>` is a
date (`2026-12-17`) or a document code (`magazine-0001`). Only subscribers receive a token.
`/newspaper` shows the plans or, once subscribed, the editions to choose from. `/editions` lists every
edition by month. Both need a `cypenewsflip` backend that has `GET /api/issues/catalog`.

1. Here: copy `backend/.env.example` to `backend/.env` and fill in `EMBED_TOKEN_SECRET`
   with the same value as the `cypenewsflip` backend.
2. In `cypenewsflip/frontend/.env`: set `VITE_EMBED_ORIGINS=http://localhost:5176`, then restart it.

**Loading message:** the page shows one centered spinner until the Flipbook sends `flipbook:loaded`, and
keeps the iframe hidden until then. Deploy a `cypenewsflip` frontend that sends this message first;
with an older one the spinner never goes away.

Zooming and page turning happen inside the Flipbook; see the `cypenewsflip` README.

## Test

```sh
npm test --prefix backend
```
