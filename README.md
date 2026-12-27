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
npm run dev --prefix frontend   # http://localhost:5173 (or the next free port)
```

The Vite dev server forwards `/api` requests to the backend.
