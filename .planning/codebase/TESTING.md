# BloodLink — Testing

## Current State

**No automated test framework is installed or configured.**

- No `test` script in `package.json`
- No test directories (`__tests__/`, `test/`, `spec/`)
- No test dependencies (jest, mocha, chai, supertest, etc.)
- No CI/CD pipeline configuration

## Manual Testing

Testing is performed manually via:
1. **Seed data:** `npm run seed` populates realistic test data
2. **Browser testing:** Direct navigation to dashboard pages
3. **API testing:** Console/network tab inspection
4. **Dev auto-bypass:** reCAPTCHA auto-passes in development mode (`captchaService.js` line 9)

## Test Accounts (from `server/db/seed.js`)

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@bloodlink.com` | `admin123` |
| Staff | `staff@bloodlink.com` | `staff123` |
| Donor | `donor@bloodlink.com` | `donor123` |
| Patient | `patient@bloodlink.com` | `patient123` |

Password pattern: `{role}123`

## Recommended Testing Strategy

### Priority 1: API Integration Tests
- Auth routes (login, register, Google callback)
- Hospital dashboard CRUD operations
- Blood request lifecycle (create → approve → fulfill)

### Priority 2: Database Integrity
- Trigger behavior (donation → inventory sync)
- Foreign key constraints
- Unique constraint enforcement

### Priority 3: Frontend Smoke Tests
- Page load without JS errors
- Auth guard redirects
- Role-based panel visibility
