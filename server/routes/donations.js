'use strict';
const express = require('express');
const router = express.Router();
const supabase = require('../db/supabaseClient');
const { authenticate, requireRole } = require('../middleware/auth');

// GET /api/donations
router.get('/', authenticate, async (req, res) => {
  try {
    let query = supabase.from('donations').select('*, hospitals(name, city), donors(blood_type, users(name))').order('created_at', { ascending: false });
    if (req.user.role === 'donor') {
      const { data: donor } = await supabase.from('donors').select('id').eq('user_id', req.user.id).single();
      if (donor) query = query.eq('donor_id', donor.id);
    }
    const { data: donations } = await query;
    res.json({ success: true, data: donations || [] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/donations
router.post('/', authenticate, requireRole('staff', 'admin'), async (req, res) => {
  const { donorId, hospitalId, bloodType, units, donationDate, notes } = req.body;
  try {
    const { data: donation, error } = await supabase.from('donations').insert([{
      donor_id: donorId, hospital_id: hospitalId,
      blood_type: bloodType, units: units || 1,
      donation_date: donationDate || new Date().toISOString().split('T')[0],
      status: 'completed', points_earned: 200, notes: notes || ''
    }]).select().single();
    if (error) throw error;
    // Update donor points
    const { data: donor } = await supabase.from('donors').select('points, total_donations').eq('id', donorId).single();
    if (donor) {
      await supabase.from('donors').update({ points: (donor.points || 0) + 200, total_donations: (donor.total_donations || 0) + 1 }).eq('id', donorId);
    }
    res.status(201).json({ success: true, data: donation });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
