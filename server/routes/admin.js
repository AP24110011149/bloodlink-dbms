'use strict';
const express = require('express');
const router = express.Router();
const supabase = require('../db/supabaseClient');
const { authenticate, requireRole } = require('../middleware/auth');

// GET /api/admin/users
router.get('/users', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { data: users } = await supabase.from('users').select('id, name, email, role, is_active, created_at, hospital_id').order('created_at', { ascending: false });
    res.json({ success: true, data: users || [] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/admin/users/:id
router.put('/users/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { role, is_active } = req.body;
    const updates = {};
    if (role) updates.role = role;
    if (is_active !== undefined) updates.is_active = is_active;
    await supabase.from('users').update(updates).eq('id', req.params.id);
    res.json({ success: true, message: 'User updated' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/admin/stats
router.get('/stats', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { count: users } = await supabase.from('users').select('*', { count: 'exact', head: true });
    const { count: hospitals } = await supabase.from('hospitals').select('*', { count: 'exact', head: true });
    const { count: donations } = await supabase.from('donations').select('*', { count: 'exact', head: true });
    const { count: requests } = await supabase.from('blood_requests').select('*', { count: 'exact', head: true });
    res.json({ success: true, data: { users, hospitals, donations, requests } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
