'use strict';
const express = require('express');
const router = express.Router();
const supabase = require('../db/supabaseClient');
const { authenticate, requireRole } = require('../middleware/auth');

// GET /api/donors
router.get('/', async (req, res) => {
  try {
    const { city, blood_type, search } = req.query;
    let query = supabase.from('donors').select('*, users(name, email, phone)').order('points', { ascending: false });
    if (blood_type) query = query.eq('blood_type', blood_type);
    if (city) query = query.eq('city', city);
    const { data: donors } = await query;
    res.json({ success: true, data: donors || [], count: donors?.length || 0 });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/donors/profile & /api/donors/me
router.get(['/profile', '/me'], authenticate, async (req, res) => {
  try {
    const { data: donor } = await supabase.from('donors').select('*, users(name, email, phone)').eq('user_id', req.user.id).single();
    if (!donor) return res.status(404).json({ success: false, error: 'Donor profile not found' });
    res.json({ success: true, data: donor });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/donors/profile & /api/donors/me
router.put(['/profile', '/me'], authenticate, async (req, res) => {
  try {
    const { name, phone, city, medicalHistory, blood_type, dob, gender } = req.body;
    
    // 1. Update user fields
    const userUpdates = {};
    if (name) userUpdates.name = name;
    if (phone) userUpdates.phone = phone;
    if (Object.keys(userUpdates).length > 0) {
      const { error: userErr } = await supabase.from('users').update(userUpdates).eq('id', req.user.id);
      if (userErr) console.warn('User update warning:', userErr.message);
    }
    
    // 2. Update donor fields
    const donorUpdates = {};
    if (city) donorUpdates.city = city;
    if (medicalHistory) donorUpdates.medical_history = medicalHistory;
    if (blood_type) donorUpdates.blood_type = blood_type;
    if (dob) donorUpdates.dob = dob;
    if (gender) donorUpdates.gender = gender;
    
    if (Object.keys(donorUpdates).length > 0) {
      let { error: donorErr } = await supabase.from('donors').update(donorUpdates).eq('user_id', req.user.id);
      
      // Self-healing: if columns don't exist in Supabase table, remove them and retry
      if (donorErr && donorErr.code === 'PGRST204') {
        console.warn('Supabase missing columns detected, performing self-healing retry...');
        const msg = donorErr.message.toLowerCase();
        if (msg.includes('medical_history')) delete donorUpdates.medical_history;
        if (msg.includes('dob')) delete donorUpdates.dob;
        if (msg.includes('gender')) delete donorUpdates.gender;
        
        // Retry update
        const retryResult = await supabase.from('donors').update(donorUpdates).eq('user_id', req.user.id);
        donorErr = retryResult.error;
      }
      
      if (donorErr) {
        return res.status(400).json({ success: false, error: donorErr.message });
      }
    }

    res.json({ success: true, message: 'Donor profile updated successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/donors/leaderboard
router.get('/leaderboard', async (req, res) => {
  try {
    const { data: donors } = await supabase.from('donors').select('blood_type, city, points, badge_tier, total_donations, users(name)').order('points', { ascending: false }).limit(20);
    res.json({ success: true, data: donors || [] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
