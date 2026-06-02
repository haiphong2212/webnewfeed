# NewsFeed Web

React + TypeScript web client for the `D:\newfeed` news/chat backend.

## What is included

- News reader with category filters, search, article detail view, and local bookmarks.
- API integration for the `D:\newfeed` gateway:
  - `GET /v1/search/articles`
  - `POST /v1/articles/publish`
  - `POST /v1/search/articles`
  - `PUT /v1/users/:id/profile`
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

The current backend does not expose a full article list/detail endpoint through the gateway. The web client uses search results when available and local fallback article data otherwise.
