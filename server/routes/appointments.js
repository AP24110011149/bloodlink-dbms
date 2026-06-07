'use strict';
const express = require('express');
const router = express.Router();
const supabase = require('../db/supabaseClient');
const { authenticate, requireRole } = require('../middleware/auth');

// GET /api/appointments
router.get('/', authenticate, async (req, res) => {
  try {
    let query = supabase.from('appointments').select('*, hospitals(name, city), donors(blood_type, users(name, email, phone))').order('appointment_date', { ascending: true });
    if (req.user.role === 'donor') {
      const { data: donor } = await supabase.from('donors').select('id').eq('user_id', req.user.id).single();
      if (donor) query = query.eq('donor_id', donor.id);
    }
    const { data: appointments } = await query;
    res.json({ success: true, data: appointments || [] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/appointments
router.post('/', authenticate, async (req, res) => {
  const { hospitalId, appointmentDate, appointmentTime, notes } = req.body;
  if (!hospitalId || !appointmentDate || !appointmentTime) return res.status(400).json({ success: false, error: 'Hospital, date and time are required' });
  try {
    const { data: donor } = await supabase.from('donors').select('id').eq('user_id', req.user.id).single();
    if (!donor) return res.status(400).json({ success: false, error: 'Donor profile not found' });
    const { data: appt, error } = await supabase.from('appointments').insert([{
      donor_id: donor.id, hospital_id: hospitalId,
      appointment_date: appointmentDate, appointment_time: appointmentTime,
      status: 'confirmed', notes: notes || ''
    }]).select().single();
    if (error) throw error;
    res.status(201).json({ success: true, data: appt });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/appointments/:id
router.delete('/:id', authenticate, async (req, res) => {
  try {
    await supabase.from('appointments').update({ status: 'cancelled' }).eq('id', req.params.id);
    res.json({ success: true, message: 'Appointment cancelled' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
