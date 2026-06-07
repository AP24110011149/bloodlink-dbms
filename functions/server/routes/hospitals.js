'use strict';
/* ============================================================
   BLOODLINK — HOSPITALS ROUTES
   GET  /api/hospitals          — list all (with inventory)
   GET  /api/hospitals/:id      — single hospital
   POST /api/hospitals          — add hospital (admin)
   PUT  /api/hospitals/:id      — update (admin)
   DELETE /api/hospitals/:id    — deactivate (admin)
   ============================================================ */
const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { authenticate, requireRole } = require('../middleware/auth');

// GET /api/hospitals
router.get('/', (req, res) => {
  const { city, blood_type, availability, search } = req.query;

  let hospitals = db.prepare('SELECT * FROM hospitals WHERE is_active = 1 ORDER BY id').all();

  // Attach inventory to each hospital with premium keys
  hospitals = hospitals.map(h => {
    const inventory = db.prepare('SELECT blood_type as bloodType, blood_type, units_available as units, last_updated FROM blood_inventory WHERE hospital_id = ?').all(h.id);
    const invMap = {};
    inventory.forEach(i => { invMap[i.bloodType] = i.units; }); // Mapping to camelCase for dashboard
    const totalUnits = Object.values(invMap).reduce((a, b) => a + b, 0);
    return { ...h, inventory: invMap, total_units: totalUnits, inventory_items: inventory };
  });

  // Filter by city
  if (city) hospitals = hospitals.filter(h => h.city.toLowerCase() === city.toLowerCase());
  // Filter by blood type availability
  if (blood_type) {
    hospitals = hospitals.filter(h => (h.inventory[blood_type] || 0) > 0);
    if (availability === 'critical') hospitals = hospitals.filter(h => (h.inventory[blood_type] || 0) < 50);
    else if (availability === 'low') hospitals = hospitals.filter(h => { const u = h.inventory[blood_type] || 0; return u >= 50 && u < 200; });
    else if (availability === 'available') hospitals = hospitals.filter(h => (h.inventory[blood_type] || 0) >= 200);
  }
  // Search
  if (search) {
    const q = search.toLowerCase();
    hospitals = hospitals.filter(h => h.name.toLowerCase().includes(q) || h.city.toLowerCase().includes(q));
  }

  res.json({ success: true, data: hospitals, count: hospitals.length });
});

// GET /api/hospitals/:id
router.get('/:id', (req, res) => {
  const hospital = db.prepare('SELECT * FROM hospitals WHERE id = ? AND is_active = 1').get(req.params.id);
  if (!hospital) return res.status(404).json({ success: false, error: 'Hospital not found' });
  const inventory = db.prepare('SELECT blood_type, units_available FROM blood_inventory WHERE hospital_id = ?').all(hospital.id);
  const invMap = {};
  inventory.forEach(i => { invMap[i.blood_type] = i.units_available; });
  const expiry = db.prepare('SELECT * FROM blood_expiry WHERE hospital_id = ? ORDER BY expiry_date ASC').all(hospital.id);
  res.json({ success: true, data: { ...hospital, inventory: invMap, expiry } });
});

// POST /api/hospitals (admin only)
router.post('/', authenticate, requireRole('admin'), (req, res) => {
  const { name, address, city, state, lat, lng, phone, email, operating_hours } = req.body;
  if (!name || !city) return res.status(400).json({ success: false, error: 'Name and city are required' });
  const result = db.prepare('INSERT INTO hospitals (name, address, city, state, lat, lng, phone, email, operating_hours) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(name, address, city, state, lat, lng, phone, email, operating_hours || '24/7');
  // Initialize empty inventory
  const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
  bloodTypes.forEach(bt => db.prepare('INSERT INTO blood_inventory (hospital_id, blood_type, units_available) VALUES (?, ?, 0)').run(result.lastInsertRowid, bt));
  res.status(201).json({ success: true, data: { id: result.lastInsertRowid, message: 'Hospital added successfully' } });
});

// PUT /api/hospitals/:id/inventory — update inventory (staff/admin)
router.put('/:id/inventory', authenticate, requireRole('staff', 'admin'), (req, res) => {
  const { blood_type, units } = req.body;
  const hospitalId = req.params.id;
  if (!blood_type || units === undefined) return res.status(400).json({ success: false, error: 'blood_type and units are required' });
  db.prepare("INSERT OR REPLACE INTO blood_inventory (hospital_id, blood_type, units_available, last_updated) VALUES (?, ?, ?, datetime('now'))").run(hospitalId, blood_type, Math.max(0, units));
  db.prepare('INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)').run(req.user.id, 'UPDATE_INVENTORY', 'blood_inventory', hospitalId, `${blood_type}: ${units} units at hospital ${hospitalId}`);
  res.json({ success: true, message: 'Inventory updated' });
});

module.exports = router;
