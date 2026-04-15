# BloodLink — Code Conventions

## General Style

- **Strict mode:** All backend files start with `'use strict';`
- **Banner comments:** Each file has a header block identifying its purpose
- **Console logging:** Rich emoji-decorated console output for debugging
  - `✅` success, `❌` error, `📡` API hits, `🩺` component init, `🔒` security

## Backend Patterns

### Route Structure
```javascript
// Standard route pattern
router.get('/endpoint', authenticate, requireRole('staff', 'admin'), resolveHospital, (req, res) => {
  // Direct DB query
  const data = db.prepare('SELECT ...').all(params);
  res.json({ success: true, data });
});
```

### Response Format
All API responses follow:
```json
{ "success": true|false, "data": {...}, "error": "message" }
```

### Error Handling
- Try/catch blocks in route handlers
- Global error handler middleware at the end of `server.js`
- 500 errors show message in dev, generic message in production

### SQL Pattern
- Raw SQL via `db.prepare().get()` / `.all()` / `.run()`
- No ORM — direct SQL queries throughout
- `INSERT OR REPLACE` for upserts
- SQLite built-in functions: `datetime('now')`, `date('now')`

## Frontend Patterns

### Inline vs External JS
- `hospital-dashboard.html` — **inline** `<script>` block (largest, 500+ lines)
- Other dashboards — **external** JS files in `js/` directory
- All share `js/global.js` for common utilities

### Data Flow
```javascript
// Typical frontend pattern
async function syncData() {
  const results = await Promise.all([
    fetchWithAuth(`${API_BASE}/endpoint1`),
    fetchWithAuth(`${API_BASE}/endpoint2`),
  ]);
  globalVar1 = results[0].data;
  globalVar2 = results[1].data;
}
```

### Auth on Frontend
```javascript
let user = JSON.parse(localStorage.getItem('bl_user'));
let token = localStorage.getItem('bl_token');
// Guard: redirect to login if missing
```

### CSS Architecture
- Design tokens via CSS custom properties in `global.css`
- Glassmorphism effects: `backdrop-filter: blur()`, translucent backgrounds
- Dark navy sidebar (`--navy-900`) + white content area
- Responsive via grid/flexbox (no media queries breakpoint system)

## Naming

| Domain | Convention | Example |
|--------|-----------|---------|
| DB tables | snake_case | `blood_inventory` |
| DB columns | snake_case | `units_available` |
| JS variables | camelCase | `hospitalStats` |
| CSS classes | kebab-case | `stat-card`, `nav-link` |
| API endpoints | kebab-case | `/hospital-dashboard/overview` |
| HTML IDs | camelCase | `inventoryGrid`, `auditBody` |
