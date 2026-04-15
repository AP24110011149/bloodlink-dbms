# BloodLink — Technology Stack

## Runtime & Language

| Component | Technology | Version |
|-----------|-----------|---------|
| Language | JavaScript (ES6+) | Node 18+ |
| Runtime | Node.js | 18+ (native fetch) |
| Package Manager | npm | via `package-lock.json` |

## Backend Framework

- **Express.js** `^5.2.1` — HTTP server, routing, middleware pipeline
- Entry point: `server/server.js`
- Port: `3001` (configurable via `.env`)

## Database

- **better-sqlite3** `^12.8.0` — Synchronous SQLite3 bindings
- DB file: `server/db/bloodlink.sqlite`
- Schema: `server/db/schema.sql` (198 lines, 12 tables, 3 views, 2 triggers, 7 indexes)
- WAL mode enabled for concurrent read performance
- Foreign keys enforced via pragma

## Authentication & Security

| Library | Purpose |
|---------|---------|
| `jsonwebtoken` `^9.0.3` | JWT token generation/verification |
| `bcryptjs` `^3.0.3` | Password hashing (10 rounds) |
| `passport` `^0.7.0` | Authentication framework |
| `passport-google-oauth20` `^2.0.0` | Google OAuth 2.0 strategy |
| `cookie-session` `^2.1.1` | Session management for Passport |
| `helmet` `^8.1.0` | Security headers |
| `hpp` `^0.2.3` | HTTP Parameter Pollution protection |
| `express-rate-limit` `^8.3.2` | API rate limiting (100 req/15min) |
| `cors` `^2.8.6` | Cross-origin resource sharing |
| `xss-clean` `^0.1.4` | XSS sanitization |

## Email & External Services

| Service | Library | Purpose |
|---------|---------|---------|
| EmailJS | Native `fetch` | Transactional emails (welcome, alerts, reminders) |
| Google reCAPTCHA v2 | Native `fetch` | Bot protection on login/register |
| Google OAuth | `passport-google-oauth20` | Social login |

## Frontend

- **Vanilla HTML/CSS/JS** — No framework (multi-page architecture)
- **Chart.js** — Inventory charts (loaded via CDN)
- **Leaflet.js** — Hospital maps (bundled locally as `js/leaflet.js`)
- **Font Awesome** — Icon library (loaded via CDN)
- **Google Fonts (DM Sans)** — Typography

## Configuration

- **dotenv** `^17.4.1` — Environment variables from `.env`
- **cross-env** `^10.1.0` — Cross-platform env variable setting

## Dev Scripts

```json
{
  "start": "node server/server.js",
  "dev": "node --watch server/server.js",
  "seed": "node server/db/seed.js"
}
```
