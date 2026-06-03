# NewsFeed Web

React + TypeScript web client for the `D:\newfeed` news/chat backend.

## What is included

- News reader with category filters, search, article detail view, and local bookmarks.
- API integration for the `D:\newfeed` gateway:
  - `POST /v1/auth/register`
  - `POST /v1/auth/login`
  - `GET /v1/auth/validate`
  - `GET /v1/search/articles`
  - `POST /v1/articles/publish`
  - `POST /v1/search/articles`
  - `PUT /v1/users/:id/profile`
  - `GET|POST /v1/articles/:article_id/comments`
  - `POST /v1/articles/:article_id/share`
- Article discussion chat through the chat service WebSocket:
  - `ws://localhost:8006/ws/rooms/:room_id?user_id=:user_id`
- Offline fallback data and local chat history, so the UI remains usable when backend services are not running.
- Responsive layout for desktop, tablet, and mobile.

## Configuration

Create or update `.env`:

```bash
VITE_API_BASE_URL=/api
VITE_CHAT_WS_URL=ws://localhost:8006
VITE_ENV=development
```

In development, Vite proxies `/api` to `http://localhost:8000` to avoid browser CORS issues. The chat WebSocket connects directly to the chat service on port `8006`.

For deployment, set the API URL to the public gateway or keep `/api` if your web host/reverse proxy forwards `/api` to the gateway:

```bash
VITE_API_BASE_URL=/api
VITE_CHAT_WS_URL=wss://web.newfeed.site
```

Recommended production routing for `https://web.newfeed.site`:

- `/` serves the built frontend from `dist/`
- `/api/*` proxies to `api-gateway:8000` and strips `/api`
- WebSocket points directly to your production chat domain, for example `wss://chat.newfeed.site`

For Vercel, `vercel.json` rewrites `/api/*` to `https://api.newfeed.site/*`. Change that destination to your real API gateway domain before deployment.

## Development

```bash
npm install
npm run dev
```

Open `http://localhost:5173/`.

## Production check

```bash
npm run lint
npm run build
```

## Notes

The gateway search response does not include full article detail fields. The web client uses search results plus a local cache for articles published from the web UI.
