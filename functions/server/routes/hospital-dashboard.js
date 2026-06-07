'use strict';
/* ============================================================
   BLOODLINK — HOSPITAL DASHBOARD API ROUTES
   All routes scoped to the staff user's linked hospital
   ============================================================ */
const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { authenticate, requireRole } = require('../middleware/auth');
console.log('🩺 HOSPITAL ROUTER: Handshake Initialized');

// Middleware: resolve hospital_id for the logged-in staff user
function resolveHospital(req, res, next) {
  const user = db.prepare('SELECT hospital_id FROM users WHERE id = ?').get(req.user.id);
  if (!user || !user.hospital_id) {
    return res.status(403).json({ success: false, error: 'Your account is not linked to any hospital.' });
  }
  req.hospitalId = user.hospital_id;
  next();
}

// GET /api/hospital-dashboard/overview
router.get('/overview', authenticate, requireRole('staff', 'admin'), resolveHospital, (req, res) => {
  console.log(`📡 HIT: /overview | Hospital: ${req.hospitalId}`);
  const hid = req.hospitalId;
  const hospital = db.prepare('SELECT * FROM hospitals WHERE id = ?').get(hid);
  const inventory = db.prepare('SELECT blood_type, units_available, last_updated FROM blood_inventory WHERE hospital_id = ?').all(hid);
  const totalUnits = inventory.reduce((s, i) => s + i.units_available, 0);

  const today = new Date().toISOString().split('T')[0];
  const todayAppts = db.prepare("SELECT COUNT(*) as cnt FROM appointments WHERE hospital_id = ? AND appointment_date = ? AND status = 'confirmed'").get(hid, today).cnt;
  const pendingRequests = db.prepare("SELECT COUNT(*) as cnt FROM blood_requests WHERE hospital_id = ? AND status = 'Pending'").get(hid).cnt;
  const totalDonations = db.prepare('SELECT COUNT(*) as cnt FROM donations WHERE hospital_id = ?').get(hid).cnt;

  res.json({
    success: true,
    data: { hospital, inventory, totalUnits, todayAppts, pendingRequests, totalDonations }
  });
});

// GET /api/hospital-dashboard/donors — donors who donated or have appointments at this hospital
router.get('/donors', authenticate, requireRole('staff', 'admin'), resolveHospital, (req, res) => {
  const hid = req.hospitalId;
  // Donors who donated at this hospital OR have upcoming appointments
  const donors = db.prepare(`
    SELECT DISTINCT u.name, u.email, u.phone, d.blood_type, d.city, d.is_eligible,
           d.last_donation_date, d.total_donations, d.badge_tier, d.points, d.id as donor_id
    FROM donors d
    JOIN users u ON d.user_id = u.id
    WHERE d.id IN (
      SELECT donor_id FROM donations WHERE hospital_id = ?
      UNION
      SELECT donor_id FROM appointments WHERE hospital_id = ?
    )
    ORDER BY d.last_donation_date DESC
  `).all(hid, hid);
  
  // Also get ALL eligible donors in the same city as this hospital
  const hospital = db.prepare('SELECT city FROM hospitals WHERE id = ?').get(hid);
  const cityDonors = db.prepare(`
    SELECT u.name, u.email, u.phone, d.blood_type, d.city, d.is_eligible,
           d.last_donation_date, d.total_donations, d.badge_tier, d.id as donor_id
    FROM donors d JOIN users u ON d.user_id = u.id
    WHERE d.city = ? AND u.is_active = 1
    ORDER BY d.blood_type, u.name
  `).all(hospital?.city || '');

  res.json({ success: true, data: { linkedDonors: donors, cityDonors } });
});

// GET /api/hospital-dashboard/inventory
router.get('/inventory', authenticate, requireRole('staff', 'admin'), resolveHospital, (req, res) => {
  console.log(`📡 HIT: /inventory | Hospital: ${req.hospitalId}`);
  const hid = req.hospitalId;
  const inventory = db.prepare('SELECT blood_type, units_available as units, last_updated FROM blood_inventory WHERE hospital_id = ?').all(hid);
  res.json({ success: true, data: inventory });
});

// GET /api/hospital-dashboard/requests — patients who have blood requests at this hospital
router.get('/requests', authenticate, requireRole('staff', 'admin'), resolveHospital, (req, res) => {
  console.log(`📡 HIT: /requests | Hospital: ${req.hospitalId}`);
  const hid = req.hospitalId;
  const patients = db.prepare(`
    SELECT r.id, r.patient_name, r.contact_name, r.phone, r.blood_type,
           r.units_needed as units, r.urgency, r.status, r.purpose, r.created_at, r.matched_donors,
           u.email as patient_email
    FROM blood_requests r
    JOIN users u ON r.patient_user_id = u.id
    WHERE r.hospital_id = ?
    ORDER BY
      CASE r.urgency WHEN 'critical' THEN 1 WHEN 'urgent' THEN 2 ELSE 3 END,
      r.created_at DESC
  `).all(hid);
  res.json({ success: true, data: patients });
});

router.get('/patients', authenticate, requireRole('staff', 'admin'), resolveHospital, (req, res) => {
  // Alias for compatibility
  const hid = req.hospitalId;
  const patients = db.prepare(`
    SELECT r.id, r.patient_name, r.contact_name, r.phone, r.blood_type,
           r.units_needed as units, r.urgency, r.status, r.purpose, r.created_at, r.matched_donors,
           u.email as patient_email
    FROM blood_requests r
    JOIN users u ON r.patient_user_id = u.id
    WHERE r.hospital_id = ?
    ORDER BY
      CASE r.urgency WHEN 'critical' THEN 1 WHEN 'urgent' THEN 2 ELSE 3 END,
      r.created_at DESC
  `).all(hid);
  res.json({ success: true, data: patients });
});

// GET /api/hospital-dashboard/appointments — live appointment slots
router.get('/appointments', authenticate, requireRole('staff', 'admin'), resolveHospital, (req, res) => {
  const hid = req.hospitalId;
  const appointments = db.prepare(`
    SELECT a.id, a.appointment_date, a.appointment_time, a.status, a.notes, a.created_at,
           u.name as donor_name, u.email as donor_email, u.phone as donor_phone,
           d.blood_type, d.badge_tier
    FROM appointments a
    JOIN donors d ON a.donor_id = d.id
    JOIN users u ON d.user_id = u.id
    WHERE a.hospital_id = ?
    ORDER BY a.appointment_date ASC, a.appointment_time ASC
  `).all(hid);
  res.json({ success: true, data: appointments });
});

// PUT /api/hospital-dashboard/appointments/:id — mark completed/no_show
router.put('/appointments/:id', authenticate, requireRole('staff', 'admin'), resolveHospital, (req, res) => {
  const { status } = req.body;
  if (!['completed', 'no_show', 'cancelled'].includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid status' });
  }
  const appt = db.prepare('SELECT * FROM appointments WHERE id = ? AND hospital_id = ?').get(req.params.id, req.hospitalId);
  if (!appt) return res.status(404).json({ success: false, error: 'Appointment not found at your hospital' });

  db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(status, req.params.id);

  // If completed, auto-record a donation
  if (status === 'completed') {
    const donor = db.prepare('SELECT * FROM donors WHERE id = ?').get(appt.donor_id);
    if (donor) {
      db.prepare("INSERT INTO donations (donor_id, hospital_id, blood_type, units, donation_date, status, points_earned) VALUES (?, ?, ?, 1, date('now'), 'completed', 200)")
        .run(donor.id, req.hospitalId, donor.blood_type);
    }
  }

  db.prepare('INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)')
    .run(req.user.id, 'UPDATE_APPOINTMENT', 'appointments', req.params.id, `Status → ${status}`);

  res.json({ success: true, message: `Appointment marked as ${status}` });
});

// PUT /api/hospital-dashboard/requests/:id — approve/fulfill/cancel request
router.put('/requests/:id', authenticate, requireRole('staff', 'admin'), resolveHospital, (req, res) => {
  const { status } = req.body;
  if (!['Approved', 'Fulfilled', 'Cancelled'].includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid status' });
  }
  const request = db.prepare('SELECT * FROM blood_requests WHERE id = ? AND hospital_id = ?').get(req.params.id, req.hospitalId);
  if (!request) return res.status(404).json({ success: false, error: 'Request not found at your hospital' });

  db.prepare("UPDATE blood_requests SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, req.params.id);

  // If fulfilled, deduct inventory
  if (status === 'Fulfilled') {
    db.prepare(`UPDATE blood_inventory SET units_available = MAX(0, units_available - ?), last_updated = datetime('now')
      WHERE hospital_id = ? AND blood_type = ?`).run(request.units_needed, req.hospitalId, request.blood_type);
  }

  // Notify patient
  db.prepare('INSERT INTO notifications (user_id, type, title, message) VALUES (?, ?, ?, ?)')
    .run(request.patient_user_id, 'request', `Request ${status}`, `Your ${request.blood_type} request has been ${status.toLowerCase()}.`);

  // Automated Email Alert for Patient
  if (status === 'Approved') {
    const { sendRequestApprovalAlert } = require('../services/emailService');
    const patient = db.prepare('SELECT name, email FROM users WHERE id = ?').get(request.patient_user_id);
    if (patient && patient.email && sendRequestApprovalAlert) {
      sendRequestApprovalAlert(patient, request)
        .catch(err => console.error(`Approval email failed for ${patient.email}:`, err.message));
    }
  }

  res.json({ success: true, message: `Request ${status}` });
});

// POST /api/hospital-dashboard/inventory — update blood stock (Advanced Action Logic)
router.post('/inventory', authenticate, requireRole('staff', 'admin', 'hospital'), resolveHospital, (req, res) => {
  const { bloodType, blood_type, units, action = 'set' } = req.body;
  const bt = blood_type || bloodType;
  const qty = parseInt(units);

  if (!bt || isNaN(qty)) return res.status(400).json({ success: false, error: 'blood_type and valid units required' });

  // Get current
  const current = db.prepare('SELECT units_available FROM blood_inventory WHERE hospital_id = ? AND blood_type = ?').get(req.hospitalId, bt);
  let newTotal = qty;

  if (action === 'add') {
    newTotal = (current ? current.units_available : 0) + qty;
  } else if (action === 'remove') {
    newTotal = Math.max(0, (current ? current.units_available : 0) - qty);
  }

  db.prepare("INSERT OR REPLACE INTO blood_inventory (hospital_id, blood_type, units_available, last_updated) VALUES (?, ?, ?, datetime('now'))")
    .run(req.hospitalId, bt, newTotal);

  db.prepare('INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)')
    .run(req.user.id, 'UPDATE_INVENTORY', 'blood_inventory', req.hospitalId, `${bt}: ${newTotal} units (${action} ${qty})`);

  res.json({ success: true, message: `Inventory updated. New total for ${bt}: ${newTotal} units.` });
});

// GET /api/hospital-dashboard/logs — facility audit trail (and /audit alias)
router.get(['/logs', '/audit'], authenticate, requireRole('staff', 'admin'), resolveHospital, (req, res) => {
  const hid = req.hospitalId;
  // Capture ALL audit events from any user linked to this hospital, plus entity-matched events
  const logs = db.prepare(`
    SELECT a.id, a.user_id, a.action, a.entity, a.entity_id, a.detail, a.created_at,
           u.name as staff_name, u.name as user_name
    FROM audit_logs a
    LEFT JOIN users u ON a.user_id = u.id
    WHERE a.user_id IN (SELECT id FROM users WHERE hospital_id = ?)
       OR a.entity_id = ?
       OR a.user_id = ?
    ORDER BY a.created_at DESC
    LIMIT 100
  `).all(hid, hid, req.user.id);
  res.json({ success: true, data: logs });
});

// GET /api/hospital-dashboard/settings
router.get('/settings', authenticate, requireRole('staff', 'admin'), resolveHospital, (req, res) => {
  const hospital = db.prepare('SELECT name, address, city, state, phone, operating_hours, email FROM hospitals WHERE id = ?').get(req.hospitalId);
  res.json({ success: true, data: hospital });
});

// POST /api/hospital-dashboard/settings
router.post('/settings', authenticate, requireRole('staff', 'admin'), resolveHospital, (req, res) => {
  const { name, address, city, state, phone, operating_hours } = req.body;
  db.prepare('UPDATE hospitals SET name = ?, address = ?, city = ?, state = ?, phone = ?, operating_hours = ? WHERE id = ?')
    .run(name, address, city, state, phone, operating_hours, req.hospitalId);
  
  db.prepare('INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)')
    .run(req.user.id, 'PROFILE_UPDATE', 'hospitals', req.hospitalId, `Institutional profile updated by ${req.user.name}`);

  res.json({ success: true });
});

module.exports = router;
