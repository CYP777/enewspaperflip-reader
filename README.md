# enewspaperflip-reader

- `frontend/` – React + Vite (JavaScript)
- `backend/` – Node.js + Express (JavaScript)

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
  stories in `backend/sample-articles.js`. Set `DB_PATH` to store it elsewhere.
- Behind a reverse proxy, set `TRUST_PROXY` to the number of proxies. Otherwise all visitors share
  one login limit.
- Set `NODE_ENV=production` behind HTTPS so the session cookie is marked `Secure`.
- **Subscriptions are a demo:** `POST /api/subscription` grants access without payment.
  Connect a payment provider before launch.
- **Password reset:** `npm run dev` sets `DEMO_MODE=1`, which prints the link (valid once, for
  30 minutes) in the backend log instead of emailing it. `npm start` does not, and answers 503 until
  the `console.log` in `POST /api/auth/forgot-password` is replaced with an email.

## Reading page (`/read/<slug>`)

Embeds the Flipbook from the `cypenewsflip` project, following its `docs/embed.md`. `<slug>` is a
date (`2026-12-17`) or a document code (`magazine-0001`). Only subscribers receive a token.
`/read` is where readers choose an edition and `/editions` lists every edition by month; both need a
`cypenewsflip` backend that has `GET /api/issues/catalog`.

1. Here: copy `backend/.env.example` to `backend/.env` and fill in `EMBED_TOKEN_SECRET`
   with the same value as the `cypenewsflip` backend.
2. In `cypenewsflip/frontend/.env`: set `VITE_EMBED_ORIGINS=http://localhost:5176`, then restart it.

## Test

```sh
npm test --prefix backend
```
