# MABA 18+

Adults-only (18+) video site — search and watch videos from **RedTube** and
**Eporner**, completely separate from MABA Photos: no shared code, no
cross-links. English UI, dark theme, red accent. No accounts, no uploads in
this version — just search and watch.

Live site: deployed on Vercel (deploy steps below).

## What it does

- **Age gate (first screen):** full-screen gate — "This site is for adults
  only (18+)". "I am 18 or older — Enter" saves the choice in localStorage
  (the gate does not show again on this device). "I am under 18 — Exit"
  shows a plain "You must be 18 or older to enter." page. Nothing loads
  behind the gate — no thumbnails, no titles.
- **Search:** big search bar on top; the first load searches a default term
  (random page 1–3), so the home page is never empty.
- **Categories:** live chips from RedTube's categories API.
- **Video grid:** thumbnail, title, duration, views, rating, source. "Load
  more" loads the next page. Honest empty state when nothing is found.
- **Watch:** click a video — the official embed player (RedTube / Eporner)
  in a modal, plus a "Watch on RedTube / Eporner" link. **No download
  button** — embedded videos cannot be downloaded, so none is promised.
- **Sources:** server route `/api/videos` searches RedTube + Eporner
  together (official public APIs, no key needed), merges round-robin and
  dedupes. 24 videos per page. `/api/categories` returns RedTube's live
  category list.
- **No fake videos:** if a search finds nothing, a clear English empty state
  is shown.

## Local run

```bash
cd maba-18-live
npm install
npm run dev                  # http://localhost:3000
```

Production check:

```bash
npm run build
npm start
```

## Vercel deploy

1. Push this folder to a GitHub repo.
2. In Vercel: **Add New → Project → import repo**.
3. No environment variables needed — both APIs work without a key.
4. Deploy. No database, no auth.

## API routes

- `GET /api/videos?q=...&page=...&category=<id>` → `{ videos, sources, hasMore }`
- `GET /api/categories` → `{ categories }`

## Notes

- Adults only (18+). All videos are hosted by their original platforms.
- The site is set to `noindex` (robots) so search engines do not list it.
