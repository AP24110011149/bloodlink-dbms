# BloodLink — External Integrations

## Database: SQLite (better-sqlite3)

- **Connection:** `server/db/database.js`
- **Schema:** `server/db/schema.sql`
- **Seed data:** `server/db/seed.js` + `seed_hospitals.js` (500+ hospitals)
- **File:** `server/db/bloodlink.sqlite`
- Synchronous API (no callbacks/promises needed)
- WAL mode, foreign keys ON

### Tables (12)
`users`, `hospitals`, `donors`, `blood_inventory`, `blood_requests`, `donations`, `appointments`, `notifications`, `audit_logs`, `rewards`, `blood_expiry`

### Views (3)
`v_global_inventory`, `v_leaderboard`

### Triggers (2)
`trg_donation_inventory_sync` — Auto-updates inventory + donor stats on donation
`trg_users_update_at` — Auto-updates `updated_at` timestamp

## Google OAuth 2.0

- **Config:** `.env` → `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- **Callback:** `/api/auth/google/callback`
- **Strategy:** `server/routes/auth.js` (Passport GoogleStrategy)
- New Google users auto-created as 'donor' role
- Onboarding auto-completed for Google signups

## EmailJS (Multi-Account)

- **Service:** `server/services/emailService.js`
- **Account 1 (Main):** Welcome emails, request alerts, security alerts
- **Account 2 (Secondary):** Appointment reminders
- Fails gracefully in simulation mode when keys are placeholder
- Templates: `template_xpegf5u` (welcome), `template_jlkxt51` (request), `template_rw4d93d` (reminder)

## Google reCAPTCHA v2

- **Service:** `server/services/captchaService.js`
- **Endpoint:** `https://www.google.com/recaptcha/api/siteverify`
- Auto-bypassed in development mode (`NODE_ENV=development`)
- Applied to: login, register, onboarding

## Leaflet.js (Maps)

- **Bundled locally:** `js/leaflet.js` + `css/leaflet.css`
- Used on: `hospitals.html` for hospital location maps
- Renders hospital markers with lat/lng from database

## CDN Dependencies

- Font Awesome 6.x — Icons across all pages
- Google Fonts (DM Sans) — Typography
- Chart.js — Bar charts on hospital dashboard inventory
