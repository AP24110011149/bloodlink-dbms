'use strict';
/* ============================================================
   BLOODLINK — DONATIONS ROUTES (DBMS Optimized)
   Using SQL Triggers for Inventory and Point Synchronization
   ============================================================ */
const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { authenticate } = require('../middleware/auth');

function computeBadge(total) {
  if (total >= 15) return 'Platinum';
  if (total >= 10) return 'Gold';
  if (total >= 5) return 'Silver';
  if (total >= 1) return 'Bronze';
  return 'None';
}

// GET /api/donations
router.get('/', authenticate, (req, res) => {
  let donations;
  if (req.user.role === 'donor') {
    const donor = db.prepare('SELECT id FROM donors WHERE user_id = ?').get(req.user.id);
    if (!donor) return res.json({ success: true, data: [] });
    donations = db.prepare(`
      SELECT dn.*, h.name as hospital_name, h.city as hospital_city
      FROM donations dn
      JOIN hospitals h ON dn.hospital_id = h.id
      WHERE dn.donor_id = ?
      ORDER BY dn.donation_date DESC
    `).all(donor.id);
  } else {
    donations = db.prepare(`
      SELECT dn.*, h.name as hospital_name, h.city as hospital_city, u.name as donor_name, d.blood_type
      FROM donations dn
      JOIN hospitals h ON dn.hospital_id = h.id
      JOIN donors d ON dn.donor_id = d.id
      JOIN users u ON d.user_id = u.id
      ORDER BY dn.donation_date DESC
      LIMIT 100
    `).all();
  }
  res.json({ success: true, data: donations });
});

// POST /api/donations — record a donation
router.post('/', authenticate, (req, res) => {
  const { hospitalId, bloodType, units = 1, donationDate, donorId } = req.body;
  if (!hospitalId || !bloodType) {
    return res.status(400).json({ success: false, error: 'hospitalId and bloodType are required' });
  }

  let dId = donorId;
  if (req.user.role === 'donor') {
    const donor = db.prepare('SELECT id FROM donors WHERE user_id = ?').get(req.user.id);
    if (!donor) return res.status(400).json({ success: false, error: 'Donor profile not found' });
    dId = donor.id;
  }

  const date = donationDate || new Date().toISOString().split('T')[0];
  const pointsEarned = 200 * units;

  /* 
     DBMS NOTE: We ONLY insert into the 'donations' table.
     The SQL Trigger 'trg_donation_inventory_sync' automatically:
     1. Updates the blood_inventory table (+ units)
     2. Updates the donor's total_donations field
     3. Updates the donor's points field
  */
  const result = db.prepare(`
    INSERT INTO donations (donor_id, hospital_id, blood_type, units, donation_date, status, points_earned)
    VALUES (?, ?, ?, ?, ?, 'completed', ?)
  `).run(dId, hospitalId, bloodType, units, date, pointsEarned);

  // Fetch updated stats to return to frontend (Badge logic still in JS for display)
  const donor = db.prepare('SELECT * FROM donors WHERE id = ?').get(dId);
  const newBadge = computeBadge(donor.total_donations);
  
  // If badge changed, update it (we could also trigger this in SQL, but keeping it here for simple logic)
  if (newBadge !== donor.badge_tier) {
    db.prepare('UPDATE donors SET badge_tier = ? WHERE id = ?').run(newBadge, dId);
  }

  // Notification
  const donorUser = db.prepare('SELECT user_id FROM donors WHERE id = ?').get(dId);
  if (donorUser) {
    db.prepare('INSERT INTO notifications (user_id, type, title, message) VALUES (?, ?, ?, ?)')
      .run(donorUser.user_id, 'info', 'Donation Recorded ✅', `Your ${bloodType} donation (${units} unit) has been recorded via DBMS automation.`);
  }

  res.status(201).json({ 
    success: true, 
    data: { 
        id: result.lastInsertRowid, 
        pointsEarned, 
        newBadge, 
        newTotal: donor.total_donations, 
        newPoints: donor.points 
    } 
  });
});

module.exports = router;
