# BloodLink — Directory Structure

## Root Layout

```
Blood/
├── .env                          # Environment variables (secrets, API keys)
├── .gitignore
├── package.json                  # Node.js project manifest
├── package-lock.json
│
├── index.html                    # Landing page (28KB)
├── login.html                    # Login page with reCAPTCHA (7KB)
├── register.html                 # Registration form (8KB)
├── about.html                    # About page (13KB)
├── hospitals.html                # Hospital directory + Leaflet map (9KB)
├── request.html                  # Blood request form (13KB)
├── admin.html                    # Admin dashboard (15KB)
├── donor-dashboard.html          # Donor command center (31KB)
├── patient-dashboard.html        # Patient dashboard (25KB)
├── patient_dashboard.html        # Legacy patient dashboard (26KB)
├── hospital-dashboard.html       # Hospital staff command center (55KB)
│
├── css/                          # Stylesheets
│   ├── global.css                # Shared design tokens, base styles (13KB)
│   ├── landing.css               # Landing page styles (26KB)
│   ├── auth.css                  # Login/register styles (12KB)
│   ├── dashboard.css             # Donor dashboard styles (26KB)
│   ├── hospital-dashboard.css    # Hospital dashboard styles (4KB)
│   ├── patient.css               # Patient dashboard styles (29KB)
│   ├── admin.css                 # Admin panel styles (11KB)
│   ├── hospitals.css             # Hospital directory styles (15KB)
│   ├── request.css               # Blood request styles (10KB)
│   ├── leaflet.css               # Leaflet maps styles (15KB)
│
├── js/                           # Frontend JavaScript
│   ├── global.js                 # Shared utilities, toast, auth helpers (10KB)
│   ├── landing.js                # Landing page animations + stats (9KB)
│   ├── auth.js                   # Login/register logic (8KB)
│   ├── api.js                    # API client utilities (12KB)
│   ├── admin.js                  # Admin panel logic (17KB)
│   ├── donor-dashboard.js        # Donor dashboard logic (46KB)
│   ├── hospital-dashboard.js     # Hospital dashboard logic (12KB)
│   ├── patient-dashboard.js      # Patient dashboard logic (17KB)
│   ├── hospitals.js              # Hospital directory + map (11KB)
│   ├── request.js                # Blood request form (6KB)
│   ├── leaflet.js                # Leaflet.js library (148KB)
│
├── server/                       # Backend
│   ├── server.js                 # Express app + consolidated routes (10KB)
│   ├── db/
│   │   ├── database.js           # SQLite connection + schema init (1KB)
│   │   ├── schema.sql            # Full schema (198 lines, 12 tables)
│   │   ├── seed.js               # Test data seeder (8KB)
│   │   ├── setup_dbms.js         # DB setup helper (1KB)
│   │   └── bloodlink.sqlite      # SQLite database file (700KB)
│   ├── middleware/
│   │   └── auth.js               # JWT verify + RBAC middleware (2KB)
│   ├── routes/
│   │   ├── auth.js               # Auth routes: login, register, Google, onboarding (14KB)
│   │   ├── hospitals.js          # Hospital CRUD (5KB)
│   │   ├── donors.js             # Donor CRUD + leaderboard (5KB)
│   │   ├── donations.js          # Donation records (4KB)
│   │   ├── requests.js           # Blood request CRUD (7KB)
│   │   ├── appointments.js       # Appointment scheduling (3KB)
│   │   ├── notifications.js      # User notifications (1KB)
│   │   ├── admin.js              # Admin panel routes (6KB)
│   │   └── hospital-dashboard.js # Hospital dashboard API (12KB)
│   └── services/
│       ├── emailService.js       # EmailJS multi-account bridge (4KB)
│       └── captchaService.js     # reCAPTCHA verification (1KB)
│
├── seed_hospitals.js             # Large hospital seeder (59KB, 500+ hospitals)
└── node_modules/                 # Dependencies
```

## Key Locations

| What | Where |
|------|-------|
| Server entry | `server/server.js` |
| Database schema | `server/db/schema.sql` |
| Auth logic | `server/routes/auth.js` |
| Hospital dashboard API | `server/routes/hospital-dashboard.js` |
| Hospital dashboard UI | `hospital-dashboard.html` (inline JS + external CSS) |
| Environment secrets | `.env` |
| Test seed data | `server/db/seed.js` |

## Naming Conventions

- **HTML pages:** kebab-case (`hospital-dashboard.html`)
- **Backend routes:** kebab-case files, RESTful endpoints
- **CSS:** One stylesheet per page, plus `global.css` shared
- **JS:** One script per page, plus `global.js` shared
- **Database:** snake_case for tables and columns
