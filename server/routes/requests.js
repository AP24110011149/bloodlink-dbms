'use strict';
const express = require('express');
const router = express.Router();
const supabase = require('../db/supabaseClient');
const { authenticate, requireRole } = require('../middleware/auth');

// GET /api/requests
router.get('/', authenticate, async (req, res) => {
  try {
    let query = supabase.from('blood_requests').select('*, hospitals(name)').order('created_at', { ascending: false }).limit(100);
    if (req.user.role === 'patient') query = query.eq('patient_user_id', req.user.id);
    const { data: requests } = await query;
    res.json({ success: true, data: requests || [], count: requests?.length || 0 });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/requests
router.post('/', authenticate, async (req, res) => {
  const { patientName, contactName, phone, bloodType, unitsNeeded, urgency, purpose, hospitalId, city, notes, broadcast } = req.body;
  if (!patientName || !phone || !bloodType || !city) return res.status(400).json({ success: false, error: 'Patient name, phone, blood type, and city are required' });
  try {
    const { data: newReq, error } = await supabase.from('blood_requests').insert([{
      patient_user_id: req.user.id,
      patient_name: patientName, contact_name: contactName || patientName,
      phone, blood_type: bloodType, units_needed: unitsNeeded || 1,
      urgency: urgency || 'urgent', hospital_id: hospitalId || null, city, status: 'Pending'
    }]).select().single();
    if (error) throw error;
    res.status(201).json({ success: true, data: { id: newReq.id, matchedDonors: 0 } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/requests/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const { data: req_data } = await supabase.from('blood_requests').select('*, hospitals(name, city, phone)').eq('id', req.params.id).single();
    if (!req_data) return res.status(404).json({ success: false, error: 'Request not found' });
    if (req.user.role === 'patient' && req_data.patient_user_id !== req.user.id) return res.status(403).json({ success: false, error: 'Access denied' });
    res.json({ success: true, data: req_data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/requests/:id/status
router.put('/:id/status', authenticate, requireRole('staff', 'admin'), async (req, res) => {
  const { status } = req.body;
  if (!['Pending', 'Approved', 'Fulfilled', 'Cancelled'].includes(status)) return res.status(400).json({ success: false, error: 'Invalid status' });
  try {
    const { data: request } = await supabase.from('blood_requests').select('*').eq('id', req.params.id).single();
    if (!request) return res.status(404).json({ success: false, error: 'Request not found' });
    await supabase.from('blood_requests').update({ status }).eq('id', req.params.id);
    res.json({ success: true, message: `Request status updated to ${status}` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
