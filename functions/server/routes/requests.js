'use strict';
/* ============================================================
   BLOODLINK — BLOOD REQUESTS ROUTES
   GET  /api/requests       — all (admin/staff) or mine (patient)
   POST /api/requests       — create request
   GET  /api/requests/:id   — single request
   PUT  /api/requests/:id/status — update status (staff/admin)
   ============================================================ */
const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { authenticate, requireRole, optionalAuth } = require('../middleware/auth');
const { sendRequestAlert, sendRequestApprovalAlert } = require('../services/emailService');

// GET /api/requests
router.get('/', authenticate, (req, res) => {
  const { status, urgency, city } = req.query;
  let query, params = [];

  if (req.user.role === 'patient') {
    query = `SELECT r.*, h.name as hospital_name FROM blood_requests r LEFT JOIN hospitals h ON r.hospital_id = h.id WHERE r.patient_user_id = ?`;
    params = [req.user.id];
  } else {
    query = `SELECT r.*, h.name as hospital_name, u.name as patient_user_name FROM blood_requests r LEFT JOIN hospitals h ON r.hospital_id = h.id JOIN users u ON r.patient_user_id = u.id WHERE 1=1`;
    if (status) { query += ' AND r.status = ?'; params.push(status); }
    if (urgency) { query += ' AND r.urgency = ?'; params.push(urgency); }
    if (city) { query += ' AND r.city = ?'; params.push(city); }
  }
  query += ' ORDER BY r.created_at DESC LIMIT 100';

  const requests = db.prepare(query).all(...params);
  res.json({ success: true, data: requests, count: requests.length });
});

// POST /api/requests
router.post('/', authenticate, (req, res) => {
  const { patientName, contactName, phone, bloodType, unitsNeeded, urgency, purpose, hospitalId, city, notes, broadcast } = req.body;
  if (!patientName || !phone || !bloodType || !city) {
    return res.status(400).json({ success: false, error: 'Patient name, phone, blood type, and city are required' });
  }

  // Simulate donor matching — count eligible donors with matching blood type in the city
  const matchedDonors = db.prepare(`
    SELECT COUNT(*) as cnt FROM donors d
    JOIN users u ON d.user_id = u.id
    WHERE d.blood_type = ? AND d.city = ? AND d.is_eligible = 1
  `).get(bloodType, city);

  const result = db.prepare(`
    INSERT INTO blood_requests (patient_user_id, patient_name, contact_name, phone, blood_type, units_needed, urgency, purpose, hospital_id, city, notes, broadcast, matched_donors)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.user.id,
    patientName, contactName || patientName,
    phone, bloodType,
    unitsNeeded || 1,
    urgency || 'urgent',
    purpose || 'Other',
    hospitalId || null,
    city, notes || null,
    broadcast ? 1 : 0,
    matchedDonors.cnt || 0
  );

  const reqId = `BL-${new Date().getFullYear()}-${String(result.lastInsertRowid).padStart(4, '0')}`;

  // Notification to requester
  db.prepare('INSERT INTO notifications (user_id, type, title, message) VALUES (?, ?, ?, ?)').run(
    req.user.id, 'request', 'Blood Request Submitted ✅',
    `Your ${urgency} request for ${bloodType} blood has been broadcast to ${matchedDonors.cnt} donors. Request ID: ${reqId}`
  );

  // Log audit
  db.prepare('INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)').run(
    req.user.id, 'CREATE_REQUEST', 'blood_requests', result.lastInsertRowid,
    `Blood request created: ${bloodType} ${unitsNeeded || 1} units ${urgency} in ${city}`
  );

  res.status(201).json({
    success: true,
    data: { id: result.lastInsertRowid, requestId: reqId, matchedDonors: matchedDonors.cnt }
  });

  // BROADCAST EMAILS (Async)
  if (broadcast) {
    const hospital = hospitalId ? db.prepare('SELECT name FROM hospitals WHERE id = ?').get(hospitalId) : null;
    const hospitalName = hospital ? hospital.name : 'a nearby hospital';

    const donors = db.prepare(`
        SELECT u.email FROM users u 
        JOIN donors d ON u.id = d.user_id 
        WHERE d.blood_type = ? AND d.city = ? AND d.is_eligible = 1
    `).all(bloodType, city);
    
    donors.forEach(donor => {
        sendRequestAlert(donor.email, { 
          patient_name: patientName, 
          blood_type: bloodType, 
          units_needed: unitsNeeded || 1, 
          urgency: urgency || 'urgent',
          hospital_name: hospitalName
        }).catch(err => console.error(`Alert failed for ${donor.email}:`, err.message));
    });
  }
});

// GET /api/requests/:id
router.get('/:id', authenticate, (req, res) => {
  const req_data = db.prepare(`
    SELECT r.*, h.name as hospital_name, h.city as hospital_city, h.phone as hospital_phone, u.name as patient_user_name
    FROM blood_requests r
    LEFT JOIN hospitals h ON r.hospital_id = h.id
    JOIN users u ON r.patient_user_id = u.id
    WHERE r.id = ?
  `).get(req.params.id);
  if (!req_data) return res.status(404).json({ success: false, error: 'Request not found' });
  // Patients can only see their own
  if (req.user.role === 'patient' && req_data.patient_user_id !== req.user.id) {
    return res.status(403).json({ success: false, error: 'Access denied' });
  }
  res.json({ success: true, data: req_data });
});

// PUT /api/requests/:id/status
router.put('/:id/status', authenticate, requireRole('staff', 'admin'), (req, res) => {
  const { status } = req.body;
  if (!['Pending', 'Approved', 'Fulfilled', 'Cancelled'].includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid status' });
  }
  const request = db.prepare('SELECT * FROM blood_requests WHERE id = ?').get(req.params.id);
  if (!request) return res.status(404).json({ success: false, error: 'Request not found' });

  db.prepare("UPDATE blood_requests SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, req.params.id);

  // Notify patient
  db.prepare('INSERT INTO notifications (user_id, type, title, message) VALUES (?, ?, ?, ?)').run(
    request.patient_user_id, 'request',
    `Request ${status}: ${request.blood_type}`,
    `Your blood request (${request.blood_type} · ${request.units_needed} units) has been ${status.toLowerCase()}.`
  );

  db.prepare('INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)').run(req.user.id, 'UPDATE_REQUEST_STATUS', 'blood_requests', req.params.id, `Status changed to ${status}`);

  // Automated Email Alert for Patient
  if (status === 'Approved') {
    const patient = db.prepare('SELECT name, email FROM users WHERE id = ?').get(request.patient_user_id);
    if (patient && patient.email) {
      sendRequestApprovalAlert(patient, request)
        .catch(err => console.error(`Approval email failed for ${patient.email}:`, err.message));
    }
  }

  res.json({ success: true, message: `Request status updated to ${status}` });
});

module.exports = router;
