'use strict';
/* ============================================================
   BLOODLINK — HOSPITAL DASHBOARD API ROUTES (Supabase Cloud)
   ============================================================ */
const express = require('express');
const router = express.Router();
const supabase = require('../db/supabaseClient');
const { authenticate, requireRole } = require('../middleware/auth');

// Middleware: resolve hospital_id
async function resolveHospital(req, res, next) {
  const hospitalId = req.user?.hospital_id;
  if (!hospitalId) return res.status(403).json({ success: false, error: 'Your account is not linked to any hospital.' });
  req.hospitalId = hospitalId;
  next();
}

// GET /overview
router.get('/overview', authenticate, requireRole('staff', 'admin'), resolveHospital, async (req, res) => {
  const hid = req.hospitalId;
  try {
    const { data: hospital } = await supabase.from('hospitals').select('*').eq('id', hid).single();
    const { data: inventory } = await supabase.from('blood_inventory').select('blood_type, units_available, updated_at').eq('hospital_id', hid);
    const totalUnits = (inventory || []).reduce((s, i) => s + i.units_available, 0);
    const today = new Date().toISOString().split('T')[0];
    const { count: todayAppts } = await supabase.from('appointments').select('*', { count: 'exact', head: true }).eq('hospital_id', hid).eq('appointment_date', today).eq('status', 'confirmed');
    const { count: pendingRequests } = await supabase.from('blood_requests').select('*', { count: 'exact', head: true }).eq('hospital_id', hid).eq('status', 'Pending');
    const { count: totalDonations } = await supabase.from('donations').select('*', { count: 'exact', head: true }).eq('hospital_id', hid);
    res.json({ success: true, data: { hospital, inventory: inventory || [], totalUnits, todayAppts: todayAppts || 0, pendingRequests: pendingRequests || 0, totalDonations: totalDonations || 0 } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /inventory
router.get('/inventory', authenticate, requireRole('staff', 'admin'), resolveHospital, async (req, res) => {
  const { data: inventory } = await supabase.from('blood_inventory').select('blood_type, units_available as units, updated_at').eq('hospital_id', req.hospitalId);
  res.json({ success: true, data: inventory || [] });
});

// GET /requests
router.get('/requests', authenticate, requireRole('staff', 'admin'), resolveHospital, async (req, res) => {
  const { data: requests } = await supabase.from('blood_requests').select('id, patient_name, contact_name, phone, blood_type, units_needed, urgency, status, city, created_at').eq('hospital_id', req.hospitalId).order('created_at', { ascending: false });
  res.json({ success: true, data: requests || [] });
});

// GET /patients (alias)
router.get('/patients', authenticate, requireRole('staff', 'admin'), resolveHospital, async (req, res) => {
  const { data: requests } = await supabase.from('blood_requests').select('id, patient_name, contact_name, phone, blood_type, units_needed, urgency, status, city, created_at').eq('hospital_id', req.hospitalId).order('created_at', { ascending: false });
  res.json({ success: true, data: requests || [] });
});

// GET /donors
router.get('/donors', authenticate, requireRole('staff', 'admin'), resolveHospital, async (req, res) => {
  const { data: hospital } = await supabase.from('hospitals').select('city').eq('id', req.hospitalId).single();
  const { data: cityDonors } = await supabase.from('donors').select('id, blood_type, city, points, badge_tier, total_donations, users(name, email, phone)').eq('city', hospital?.city || '');
  res.json({ success: true, data: { linkedDonors: [], cityDonors: cityDonors || [] } });
});

// GET /appointments
router.get('/appointments', authenticate, requireRole('staff', 'admin'), resolveHospital, async (req, res) => {
  const { data: appointments } = await supabase.from('appointments').select('id, appointment_date, appointment_time, status, notes, created_at, donors(id, blood_type, badge_tier, users(name, email, phone))').eq('hospital_id', req.hospitalId).order('appointment_date', { ascending: true });
  const formatted = (appointments || []).map(a => ({
    ...a,
    donor_name: a.donors?.users?.name,
    donor_email: a.donors?.users?.email,
    donor_phone: a.donors?.users?.phone,
    blood_type: a.donors?.blood_type,
    badge_tier: a.donors?.badge_tier,
  }));
  res.json({ success: true, data: formatted });
});

// PUT /appointments/:id
router.put('/appointments/:id', authenticate, requireRole('staff', 'admin'), resolveHospital, async (req, res) => {
  const { status } = req.body;
  if (!['completed', 'no_show', 'cancelled'].includes(status)) return res.status(400).json({ success: false, error: 'Invalid status' });
  const { data: appt } = await supabase.from('appointments').select('*').eq('id', req.params.id).eq('hospital_id', req.hospitalId).single();
  if (!appt) return res.status(404).json({ success: false, error: 'Appointment not found' });
  await supabase.from('appointments').update({ status }).eq('id', req.params.id);
  if (status === 'completed') {
    const { data: donor } = await supabase.from('donors').select('blood_type').eq('id', appt.donor_id).single();
    if (donor) await supabase.from('donations').insert([{ donor_id: appt.donor_id, hospital_id: req.hospitalId, blood_type: donor.blood_type, units: 1, status: 'completed', points_earned: 200 }]);
  }
  res.json({ success: true, message: `Appointment marked as ${status}` });
});

// PUT /requests/:id
router.put('/requests/:id', authenticate, requireRole('staff', 'admin'), resolveHospital, async (req, res) => {
  const { status } = req.body;
  if (!['Approved', 'Fulfilled', 'Cancelled'].includes(status)) return res.status(400).json({ success: false, error: 'Invalid status' });
  const { data: request } = await supabase.from('blood_requests').select('*').eq('id', req.params.id).eq('hospital_id', req.hospitalId).single();
  if (!request) return res.status(404).json({ success: false, error: 'Request not found' });
  await supabase.from('blood_requests').update({ status }).eq('id', req.params.id);
  if (status === 'Fulfilled') {
    const { data: inv } = await supabase.from('blood_inventory').select('units_available').eq('hospital_id', req.hospitalId).eq('blood_type', request.blood_type).single();
    if (inv) await supabase.from('blood_inventory').update({ units_available: Math.max(0, inv.units_available - (request.units_needed || 1)) }).eq('hospital_id', req.hospitalId).eq('blood_type', request.blood_type);
  }
  res.json({ success: true, message: `Request ${status}` });
});

// POST /inventory
router.post('/inventory', authenticate, requireRole('staff', 'admin'), resolveHospital, async (req, res) => {
  const { bloodType, blood_type, units, action = 'set' } = req.body;
  const bt = blood_type || bloodType;
  const qty = parseInt(units);
  if (!bt || isNaN(qty)) return res.status(400).json({ success: false, error: 'blood_type and valid units required' });
  const { data: current } = await supabase.from('blood_inventory').select('units_available').eq('hospital_id', req.hospitalId).eq('blood_type', bt).maybeSingle();
  let newTotal = qty;
  if (action === 'add') newTotal = (current?.units_available || 0) + qty;
  else if (action === 'remove') newTotal = Math.max(0, (current?.units_available || 0) - qty);
  await supabase.from('blood_inventory').upsert([{ hospital_id: req.hospitalId, blood_type: bt, units_available: newTotal, updated_at: new Date().toISOString() }], { onConflict: 'hospital_id,blood_type' });
  res.json({ success: true, message: `Inventory updated. New total for ${bt}: ${newTotal} units.` });
});

// GET /settings
router.get('/settings', authenticate, requireRole('staff', 'admin'), resolveHospital, async (req, res) => {
  const { data: hospital } = await supabase.from('hospitals').select('name, address, city, state, phone, operating_hours, email').eq('id', req.hospitalId).single();
  res.json({ success: true, data: hospital });
});

// POST /settings
router.post('/settings', authenticate, requireRole('staff', 'admin'), resolveHospital, async (req, res) => {
  const { name, address, city, state, phone, operating_hours } = req.body;
  await supabase.from('hospitals').update({ name, address, city, state, phone, operating_hours }).eq('id', req.hospitalId);
  res.json({ success: true });
});

// GET /logs
router.get(['/logs', '/audit'], authenticate, requireRole('staff', 'admin'), resolveHospital, async (req, res) => {
  res.json({ success: true, data: [] }); // Audit logs stubbed for cloud
});

module.exports = router;
