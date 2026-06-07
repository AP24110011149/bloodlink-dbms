'use strict';
/* ============================================================
   BLOODLINK — DONORS ROUTES
   GET  /api/donors/me          — current donor profile
   PUT  /api/donors/me          — update profile
   GET  /api/donors/:id         — view donor (staff/admin)
   GET  /api/donors             — list donors (staff/admin)
   GET  /api/donors/eligibility — check eligibility
   GET  /api/donors/leaderboard — top donors
   ============================================================ */
const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { authenticate, requireRole } = require('../middleware/auth');

// Compute badge tier
function computeBadge(totalDonations) {
  if (totalDonations >= 15) return 'Platinum';
  if (totalDonations >= 10) return 'Gold';
  if (totalDonations >= 5) return 'Silver';
  if (totalDonations >= 1) return 'Bronze';
  return 'None';
}

// GET /api/donors/leaderboard — public
router.get('/leaderboard', (req, res) => {
  const donors = db.prepare(`
    SELECT d.id, u.name, d.city, d.points, d.badge_tier, d.total_donations, d.blood_type
    FROM donors d
    JOIN users u ON d.user_id = u.id
    WHERE u.is_active = 1
    ORDER BY d.points DESC
    LIMIT 10
  `).all();
  res.json({ success: true, data: donors });
});

// GET /api/donors/eligibility — authenticated donor
router.get('/eligibility', authenticate, (req, res) => {
  const donor = db.prepare('SELECT * FROM donors WHERE user_id = ?').get(req.user.id);
  if (!donor) return res.status(404).json({ success: false, error: 'Donor profile not found' });

  const issues = [];
  let daysSince = 999;

  if (donor.last_donation_date) {
    daysSince = Math.floor((Date.now() - new Date(donor.last_donation_date)) / (1000 * 60 * 60 * 24));
    if (daysSince < 90) issues.push({ code: 'COOLDOWN', message: `Last donation was ${daysSince} days ago. Must wait ${90 - daysSince} more days.` });
  }

  const eligible = issues.length === 0;
  res.json({ success: true, data: { eligible, daysSince, issues, donor } });
});

// GET /api/donors/me
router.get('/me', authenticate, (req, res) => {
  const donor = db.prepare(`
    SELECT d.*, u.name, u.email, u.phone
    FROM donors d
    JOIN users u ON d.user_id = u.id
    WHERE d.user_id = ?
  `).get(req.user.id);
  if (!donor) return res.status(404).json({ success: false, error: 'Donor profile not found. Complete your profile first.' });

  const donations = db.prepare(`
    SELECT dn.*, h.name as hospital_name, h.city as hospital_city
    FROM donations dn
    JOIN hospitals h ON dn.hospital_id = h.id
    WHERE dn.donor_id = ?
    ORDER BY dn.donation_date DESC
  `).all(donor.id);

  const appointments = db.prepare(`
    SELECT a.*, h.name as hospital_name, h.city as hospital_city
    FROM appointments a
    JOIN hospitals h ON a.hospital_id = h.id
    WHERE a.donor_id = ? AND a.status = 'confirmed'
    ORDER BY a.appointment_date ASC
  `).all(donor.id);

  const rewardsLogs = db.prepare('SELECT * FROM rewards WHERE donor_id = ? ORDER BY earned_at DESC LIMIT 10').all(donor.id);

  res.json({ success: true, data: { ...donor, donations, appointments, rewards: rewardsLogs } });
});

// PUT /api/donors/me
router.put('/me', authenticate, (req, res) => {
  const { name, phone, bloodType, dob, gender, city, medicalHistory } = req.body;

  // Update user table
  if (name || phone) {
    db.prepare("UPDATE users SET name = COALESCE(?, name), phone = COALESCE(?, phone), updated_at = datetime('now') WHERE id = ?").run(name || null, phone || null, req.user.id);
  }

  // Update or create donor record
  const existing = db.prepare('SELECT id FROM donors WHERE user_id = ?').get(req.user.id);
  if (existing) {
    db.prepare(`UPDATE donors SET
      blood_type = COALESCE(?, blood_type),
      dob = COALESCE(?, dob),
      gender = COALESCE(?, gender),
      city = COALESCE(?, city),
      medical_history = COALESCE(?, medical_history)
    WHERE user_id = ?`).run(bloodType || null, dob || null, gender || null, city || null, medicalHistory || null, req.user.id);
  } else if (bloodType) {
    db.prepare('INSERT INTO donors (user_id, blood_type, dob, gender, city, medical_history) VALUES (?, ?, ?, ?, ?, ?)').run(req.user.id, bloodType, dob, gender, city, medicalHistory || 'None');
  }

  res.json({ success: true, message: 'Profile updated successfully' });
});

// GET /api/donors/:id (staff/admin)
router.get('/:id', authenticate, requireRole('staff', 'admin'), (req, res) => {
  const donor = db.prepare(`
    SELECT d.*, u.name, u.email, u.phone, u.role
    FROM donors d JOIN users u ON d.user_id = u.id
    WHERE d.id = ?
  `).get(req.params.id);
  if (!donor) return res.status(404).json({ success: false, error: 'Donor not found' });
  res.json({ success: true, data: donor });
});

// GET /api/donors (staff/admin)
router.get('/', authenticate, requireRole('staff', 'admin'), (req, res) => {
  const donors = db.prepare(`
    SELECT d.id, u.name, u.email, u.phone, d.blood_type, d.city, d.points, d.badge_tier, d.total_donations, d.last_donation_date
    FROM donors d JOIN users u ON d.user_id = u.id
    WHERE u.is_active = 1
    ORDER BY d.points DESC
  `).all();
  res.json({ success: true, data: donors, count: donors.length });
});

module.exports = router;
