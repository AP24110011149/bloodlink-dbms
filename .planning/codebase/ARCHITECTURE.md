# BloodLink — Architecture

## Pattern: Multi-Page Application (MPA) + REST API

BloodLink follows a traditional server-rendered multi-page architecture with a REST API backend.

```
┌──────────────────────────────────────────────┐
│                  BROWSER                     │
│  ┌─────────┐ ┌──────────┐ ┌──────────────┐  │
│  │index.html│ │login.html│ │hospital-     │  │
│  │         │ │          │ │dashboard.html│  │
│  └────┬────┘ └────┬─────┘ └──────┬───────┘  │
│       └───────────┴──────────────┘           │
│              fetch() / XHR                   │
└──────────────────┬───────────────────────────┘
                   │ HTTP :3001
┌──────────────────▼───────────────────────────┐
│              EXPRESS SERVER                   │
│  ┌──────────────────────────────────────┐    │
│  │  Middleware Pipeline                  │    │
│  │  cors → hpp → rate-limit → session   │    │
│  │  → passport → security-headers       │    │
│  └──────────────────┬───────────────────┘    │
│  ┌──────────────────▼───────────────────┐    │
│  │  API Routes (/api/*)                  │    │
│  │  auth, hospitals, donors, donations,  │    │
│  │  requests, appointments, notifications│    │
│  │  admin, hospital-dashboard            │    │
│  └──────────────────┬───────────────────┘    │
│  ┌──────────────────▼───────────────────┐    │
│  │  Services                             │    │
│  │  emailService, captchaService         │    │
│  └──────────────────┬───────────────────┘    │
│  ┌──────────────────▼───────────────────┐    │
│  │  SQLite (better-sqlite3)              │    │
│  │  bloodlink.sqlite                     │    │
│  └──────────────────────────────────────┘    │
└──────────────────────────────────────────────┘
```

## Layers

1. **Presentation (Frontend):** Static HTML pages with inline/external JS
2. **API (Routes):** Express route handlers in `server/routes/`
3. **Middleware:** Auth verification, role checks, rate limiting
4. **Services:** Email dispatch, CAPTCHA verification
5. **Data:** SQLite via better-sqlite3 (synchronous)

## Authentication Flow

```
User → Login Form → POST /api/auth/login
                     ├─ reCAPTCHA verify
                     ├─ bcrypt password check
                     ├─ JWT token generated (7d expiry)
                     ├─ audit_logs entry
                     └─ Return { token, user }

User → Google Button → GET /api/auth/google
                       ├─ Passport redirect to Google
                       ├─ Callback creates/finds user
                       ├─ JWT token generated
                       └─ Redirect to login.html?token=...
```

## Role-Based Access Control

| Role | Pages | API Access |
|------|-------|------------|
| `donor` | `donor-dashboard.html` | Appointments, donations, profile |
| `patient` | `patient-dashboard.html` | Blood requests, hospital search |
| `staff` | `hospital-dashboard.html` | Full hospital management |
| `admin` | `admin.html` | System-wide management |

## Data Flow: Blood Request Lifecycle

```
Patient creates request → blood_requests (status: Pending)
  → Hospital staff sees in dashboard
  → Staff approves → status: Approved
  → Staff fulfills → status: Fulfilled
    → blood_inventory decremented
    → notification sent to patient
```

## Entry Points

- **Server:** `server/server.js` (line 230: `app.listen`)
- **Frontend:** Each `.html` file is self-contained with inline `<script>` blocks
- **Database:** `server/db/database.js` exports singleton `db` instance
