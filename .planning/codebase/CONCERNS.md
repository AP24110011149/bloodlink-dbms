# BloodLink — Technical Concerns

## 🔴 Critical

### 1. Secrets Exposed in `.env`
- `.env` contains real API keys (Google OAuth, EmailJS, reCAPTCHA)
- **Risk:** If committed to git, credentials are exposed
- **Fix:** Ensure `.gitignore` includes `.env` before any commit

### 2. No Input Sanitization on SQL
- Direct string interpolation in some SQL queries
- `better-sqlite3` parameterized queries (`?` binding) are used in most places, which prevents SQL injection
- **But:** Audit all routes for any template literal SQL construction

### 3. JWT Secret Hardcoded as Fallback
- `server/middleware/auth.js` line 9: `process.env.JWT_SECRET || 'bloodlink_secret_key_2026'`
- If `.env` is missing, the hardcoded fallback is used
- **Risk:** Predictable secret in production

## 🟡 Moderate

### 4. Duplicate Frontend Logic
- `hospital-dashboard.html` has ~500 lines of inline JS that duplicates patterns from `js/hospital-dashboard.js`
- Some dashboards use external JS, others have inline scripts
- **Risk:** Maintenance confusion, divergent behavior

### 5. Legacy Duplicate Files
- Both `patient-dashboard.html` (25KB) and `patient_dashboard.html` (26KB) exist
- Underscore vs hyphen naming inconsistency
- `server.js` has a redirect from underscore to hyphen version (line 210)
- **Fix:** Remove one and consolidate

### 6. No Automated Tests
- Zero test coverage
- No test framework installed
- All testing is manual
- **Risk:** Regressions slip through undetected

### 7. Mixed Auth Patterns
- `server.js` has inline hospital dashboard routes (lines 150-201) that duplicate routes in `server/routes/hospital-dashboard.js`
- Both files define the same endpoints with slight differences
- **Risk:** Request handling ambiguity (Express uses first match)

## 🟢 Low / Technical Debt

### 8. SQLite Date Handling
- SQLite stores dates as TEXT via `datetime('now')` → `"2026-04-15 03:48:19"` format
- JavaScript `new Date()` needs ISO format with `T` separator
- Partially fixed with `parseSQLiteDate()` helper in hospital-dashboard
- **Debt:** Other dashboards may still have this issue

### 9. Simulated Statistics
- Several dashboard panels show inflated numbers (e.g., `totalDonors: 48000 + realCount`)
- `server.js` line 103: `totalDonors: 48000 + totalDonors`
- Looks impressive but is technically misleading

### 10. No Pagination
- Audit logs, donor lists, request lists all query with `LIMIT 100` or no limit
- **Risk:** Performance degrades with data growth

### 11. Email Service Dual-Account Complexity
- `emailService.js` manages two EmailJS accounts to bypass free tier limits
- If either account's keys expire, certain email types fail silently
- No retry logic or alerting on failure

### 12. No HTTPS in Development
- `secure: process.env.NODE_ENV === 'production'` for cookies
- Local dev uses HTTP, which is correct but session cookies won't have secure flag
- **Note:** Expected behavior, not a bug
