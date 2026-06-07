'use strict';
const express = require('express');
const router = express.Router();
const supabase = require('../db/supabaseClient');
const { authenticate, requireRole } = require('../middleware/auth');

// GET /api/hospitals
router.get('/', async (req, res) => {
  const { city, blood_type, availability, search } = req.query;
  try {
    let query = supabase.from('hospitals').select('*').eq('is_active', 1).order('id');
    const { data: hospitals, error } = await query;
    if (error) throw error;

    // Attach inventory
    const hospitalIds = hospitals.map(h => h.id);
    const { data: inventoryAll } = await supabase.from('blood_inventory').select('hospital_id, blood_type, units_available, updated_at').in('hospital_id', hospitalIds);

    let result = hospitals.map(h => {
      const inv = (inventoryAll || []).filter(i => i.hospital_id === h.id);
      const invMap = {};
      inv.forEach(i => { invMap[i.blood_type] = i.units_available; });
      const totalUnits = Object.values(invMap).reduce((a, b) => a + b, 0);
      return { ...h, inventory: invMap, total_units: totalUnits, inventory_items: inv };
    });

    if (city) result = result.filter(h => h.city?.toLowerCase() === city.toLowerCase());
    if (blood_type) {
      result = result.filter(h => (h.inventory[blood_type] || 0) > 0);
      if (availability === 'critical') result = result.filter(h => (h.inventory[blood_type] || 0) < 50);
      else if (availability === 'low') result = result.filter(h => { const u = h.inventory[blood_type] || 0; return u >= 50 && u < 200; });
      else if (availability === 'available') result = result.filter(h => (h.inventory[blood_type] || 0) >= 200);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(h => h.name?.toLowerCase().includes(q) || h.city?.toLowerCase().includes(q));
    }

    res.json({ success: true, data: result, count: result.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/hospitals/:id
router.get('/:id', async (req, res) => {
  try {
    const { data: hospital } = await supabase.from('hospitals').select('*').eq('id', req.params.id).eq('is_active', 1).single();
    if (!hospital) return res.status(404).json({ success: false, error: 'Hospital not found' });
    const { data: inventory } = await supabase.from('blood_inventory').select('blood_type, units_available').eq('hospital_id', hospital.id);
    const invMap = {};
    (inventory || []).forEach(i => { invMap[i.blood_type] = i.units_available; });
    res.json({ success: true, data: { ...hospital, inventory: invMap } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/hospitals (admin only)
router.post('/', authenticate, requireRole('admin'), async (req, res) => {
  const { name, address, city, state, lat, lng, phone, email, operating_hours } = req.body;
  if (!name || !city) return res.status(400).json({ success: false, error: 'Name and city are required' });
  try {
    const { data: newH } = await supabase.from('hospitals').insert([{ name, address, city, state, lat, lng, phone, email, operating_hours: operating_hours || '24/7' }]).select().single();
    const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
    await supabase.from('blood_inventory').insert(bloodTypes.map(bt => ({ hospital_id: newH.id, blood_type: bt, units_available: 0 })));
    res.status(201).json({ success: true, data: { id: newH.id, message: 'Hospital added successfully' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/hospitals/:id/inventory
router.put('/:id/inventory', authenticate, requireRole('staff', 'admin'), async (req, res) => {
  const { blood_type, units } = req.body;
  const hospitalId = req.params.id;
  if (!blood_type || units === undefined) return res.status(400).json({ success: false, error: 'blood_type and units are required' });
  try {
    await supabase.from('blood_inventory').upsert([{ hospital_id: hospitalId, blood_type, units_available: Math.max(0, units), updated_at: new Date().toISOString() }], { onConflict: 'hospital_id,blood_type' });
    res.json({ success: true, message: 'Inventory updated' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
