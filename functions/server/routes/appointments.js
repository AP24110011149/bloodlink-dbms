'use strict';
/* ============================================================
   BLOODLINK — APPOINTMENTS ROUTES
   GET  /api/appointments        — mine (donor)
   POST /api/appointments        — book
   PUT  /api/appointments/:id    — cancel/reschedule
   ============================================================ */
const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { sendAppointmentConfirmation } = require('../services/emailService');

// GET /api/appointments
router.get('/', authenticate, (req, res) => {
  const donor = db.prepare('SELECT id FROM donors WHERE user_id = ?').get(req.user.id);
  if (!donor) return res.json({ success: true, data: [] });
  const appts = db.prepare(`
    SELECT a.*, h.name as hospital_name, h.city as hospital_city, h.address as hospital_address
    FROM appointments a
    JOIN hospitals h ON a.hospital_id = h.id
    WHERE a.donor_id = ?
    ORDER BY a.appointment_date ASC
  `).all(donor.id);
  res.json({ success: true, data: appts });
});

// POST /api/appointments
router.post('/', authenticate, (req, res) => {
  const { hospitalId, appointmentDate, appointmentTime, notes } = req.body;
  if (!hospitalId || !appointmentDate || !appointmentTime) {
    return res.status(400).json({ success: false, error: 'Hospital, date and time are required' });
  }

  const donor = db.prepare('SELECT id FROM donors WHERE user_id = ?').get(req.user.id);
  if (!donor) return res.status(400).json({ success: false, error: 'Donor profile not found. Complete your profile first.' });

  // Check for existing confirmed appointment on the same date
  const existing = db.prepare("SELECT id FROM appointments WHERE donor_id = ? AND appointment_date = ? AND status = 'confirmed'").get(donor.id, appointmentDate);
  if (existing) {
    return res.status(409).json({ success: false, error: 'You already have an appointment on this date' });
  }

  const result = db.prepare("INSERT INTO appointments (donor_id, hospital_id, appointment_date, appointment_time, status, notes) VALUES (?, ?, ?, ?, 'confirmed', ?)").run(donor.id, hospitalId, appointmentDate, appointmentTime, notes || null);

  const hospital = db.prepare('SELECT name FROM hospitals WHERE id = ?').get(hospitalId);
  db.prepare('INSERT INTO notifications (user_id, type, title, message) VALUES (?, ?, ?, ?)').run(req.user.id, 'appointment', '📅 Appointment Confirmed', `Your donation appointment at ${hospital?.name || 'the hospital'} on ${appointmentDate} at ${appointmentTime} is confirmed.`);

  // Automated Email Bridge
  const fullUser = db.prepare('SELECT name, email FROM users WHERE id = ?').get(req.user.id);
  if (fullUser && fullUser.email) {
    sendAppointmentConfirmation(fullUser, hospital?.name || 'BloodLink Center', appointmentDate, appointmentTime)
      .catch(err => console.error(`Failed to send appt email to ${fullUser.email}:`, err.message));
  }

  res.status(201).json({ success: true, data: { id: result.lastInsertRowid } });
});

// PUT /api/appointments/:id — cancel or update
router.put('/:id', authenticate, (req, res) => {
  const { status } = req.body;
  const donor = db.prepare('SELECT id FROM donors WHERE user_id = ?').get(req.user.id);
  if (!donor) return res.status(404).json({ success: false, error: 'Donor not found' });
  const appt = db.prepare('SELECT * FROM appointments WHERE id = ? AND donor_id = ?').get(req.params.id, donor.id);
  if (!appt) return res.status(404).json({ success: false, error: 'Appointment not found' });
  db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(status || 'cancelled', req.params.id);
  res.json({ success: true, message: 'Appointment updated' });
});

module.exports = router;
