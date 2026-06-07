'use strict';
/* ============================================================
   BLOODLINK — ADMIN ROUTES
   GET  /api/admin/stats        — system-wide statistics
   GET  /api/admin/users        — all users
   PUT  /api/admin/users/:id    — toggle active/suspend
   GET  /api/admin/audit        — audit logs
   GET  /api/admin/inventory    — full inventory summary
   GET  /api/admin/expiry       — expiry alerts
   ============================================================ */
const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { authenticate, requireRole } = require('../middleware/auth');
const emailService = require('../services/emailService');

// --- Protect all admin routes ---
router.use(authenticate, requireRole('admin', 'staff'));

// POST /api/admin/test-email
router.post('/test-email', (req, res) => {
  const { email, type } = req.body;
  const targetEmail = email || req.user.email;
  const userMock = { name: 'Test User', email: targetEmail, role: 'donor' };

  let promise;
  switch (type) {
    case 'welcome':
      promise = emailService.sendWelcomeEmail(userMock);
      break;
    case 'confirmation':
      promise = emailService.sendAppointmentConfirmation(userMock, 'Test Hospital', '2026-05-20', '10:00 AM');
      break;
    case 'approval':
      promise = emailService.sendRequestApprovalAlert(userMock, { blood_type: 'O+', units_needed: 2 });
      break;
    default:
      return res.status(400).json({ success: false, error: 'Invalid email type. Choose welcome, confirmation, or approval.' });
  }

  promise
    .then(result => res.json({ success: true, message: `Test email (${type}) sent to ${targetEmail}`, result }))
    .catch(err => res.status(500).json({ success: false, error: err.message }));
});

// GET /api/admin/stats
router.get('/stats', (req, res) => {
  const totalDonors = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'donor' AND is_active = 1").get().cnt;
  const totalPatients = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'patient' AND is_active = 1").get().cnt;
  const totalHospitals = db.prepare("SELECT COUNT(*) as cnt FROM hospitals WHERE is_active = 1").get().cnt;
  const totalDonations = db.prepare("SELECT COUNT(*) as cnt FROM donations WHERE status = 'completed'").get().cnt;
  const totalRequests = db.prepare('SELECT COUNT(*) as cnt FROM blood_requests').get().cnt;
  const pendingRequests = db.prepare("SELECT COUNT(*) as cnt FROM blood_requests WHERE status = 'Pending'").get().cnt;
  const criticalRequests = db.prepare("SELECT COUNT(*) as cnt FROM blood_requests WHERE status = 'Pending' AND urgency = 'critical'").get().cnt;
  const totalUnits = db.prepare('SELECT SUM(units_available) as total FROM blood_inventory').get().total || 0;
  const livesSaved = totalDonations * 3;

  // Monthly donations (last 12 months)
  const monthlyDonations = db.prepare(`
    SELECT strftime('%Y-%m', donation_date) as month, COUNT(*) as count, SUM(units) as units
    FROM donations WHERE donation_date >= date('now', '-12 months') AND status = 'completed'
    GROUP BY month ORDER BY month
  `).all();

  // Blood type distribution
  const bloodTypeDistribution = db.prepare(`
    SELECT blood_type, SUM(units_available) as total
    FROM blood_inventory GROUP BY blood_type ORDER BY total DESC
  `).all();

  // City heatmap
  const cityInventory = db.prepare(`
    SELECT h.city, SUM(bi.units_available) as total_units, COUNT(DISTINCT h.id) as hospitals
    FROM hospitals h JOIN blood_inventory bi ON h.id = bi.hospital_id
    WHERE h.is_active = 1 GROUP BY h.city ORDER BY total_units DESC
  `).all();

  // Appointments today
  const today = new Date().toISOString().split('T')[0];
  const appointmentsToday = db.prepare("SELECT COUNT(*) as cnt FROM appointments WHERE appointment_date = ? AND status = 'confirmed'").get(today).cnt;

  res.json({
    success: true,
    data: {
      totalDonors, totalPatients, totalHospitals, totalDonations, totalRequests,
      pendingRequests, criticalRequests, totalUnits, livesSaved, appointmentsToday,
      monthlyDonations, bloodTypeDistribution, cityInventory
    }
  });
});

// GET /api/admin/users
router.get('/users', (req, res) => {
  const { role, search } = req.query;
  let query = `SELECT u.id, u.name, u.email, u.phone, u.role, u.is_active, u.created_at,
    d.blood_type, d.city, d.total_donations, d.points, d.badge_tier
    FROM users u LEFT JOIN donors d ON u.id = d.user_id WHERE 1=1`;
  const params = [];
  if (role) { query += ' AND u.role = ?'; params.push(role); }
  if (search) { query += ' AND (u.name LIKE ? OR u.email LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  query += ' ORDER BY u.created_at DESC LIMIT 100';
  const users = db.prepare(query).all(...params);
  res.json({ success: true, data: users, count: users.length });
});

// PUT /api/admin/users/:id — toggle suspend/activate
router.put('/users/:id', requireRole('admin'), (req, res) => {
  const { is_active } = req.body;
  db.prepare("UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?").run(is_active ? 1 : 0, req.params.id);
  db.prepare('INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)').run(req.user.id, is_active ? 'ACTIVATE_USER' : 'SUSPEND_USER', 'users', req.params.id, `User ${is_active ? 'activated' : 'suspended'}`);
  res.json({ success: true, message: `User ${is_active ? 'activated' : 'suspended'}` });
});

// GET /api/admin/audit
router.get('/audit', (req, res) => {
  const logs = db.prepare(`
    SELECT al.*, u.name as user_name, u.email as user_email
    FROM audit_logs al LEFT JOIN users u ON al.user_id = u.id
    ORDER BY al.created_at DESC LIMIT 50
  `).all();
  res.json({ success: true, data: logs });
});

// GET /api/admin/inventory
router.get('/inventory', (req, res) => {
  const inventory = db.prepare(`
    SELECT h.id, h.name, h.city, bi.blood_type, bi.units_available, bi.last_updated
    FROM hospitals h JOIN blood_inventory bi ON h.id = bi.hospital_id
    WHERE h.is_active = 1 ORDER BY h.id, bi.blood_type
  `).all();

  // Group by hospital
  const grouped = {};
  inventory.forEach(row => {
    if (!grouped[row.id]) grouped[row.id] = { id: row.id, name: row.name, city: row.city, inventory: {} };
    grouped[row.id].inventory[row.blood_type] = row.units_available;
  });

  res.json({ success: true, data: Object.values(grouped) });
});

// GET /api/admin/expiry
router.get('/expiry', (req, res) => {
  const expiry = db.prepare(`
    SELECT be.*, h.name as hospital_name, h.city
    FROM blood_expiry be JOIN hospitals h ON be.hospital_id = h.id
    WHERE be.expiry_date >= date('now') AND be.expiry_date <= date('now', '+7 days')
    ORDER BY be.expiry_date ASC
  `).all();
  res.json({ success: true, data: expiry });
});

// GET /api/admin/leaderboard (Using Database View)
router.get('/leaderboard', (req, res) => {
  const leaderboard = db.prepare('SELECT * FROM v_leaderboard LIMIT 10').all();
  res.json({ success: true, data: leaderboard });
});

module.exports = router;
