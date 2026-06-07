'use strict';
const db = require('./server/db/database');
const bcrypt = require('bcryptjs');

const ap_hospitals = [
  { name: 'KGH - King George Hospital', city: 'Visakhapatnam', email: 'kgh.vizag@bloodlink.com', phone: '0891-2564891' },
  { name: 'Seven Hills Hospital', city: 'Visakhapatnam', email: 'sevenhills.vsp@bloodlink.com', phone: '0891-2708090' },
  { name: 'Government General Hospital', city: 'Vijayawada', email: 'ggh.vij@bloodlink.com', phone: '0866-2431039' },
  { name: 'Manipal Hospital', city: 'Vijayawada', email: 'manipal.vij@bloodlink.com', phone: '0866-2255000' },
  { name: 'RIMS - Medical College', city: 'Kadapa', email: 'rims.kadapa@bloodlink.com', phone: '08562-220200' },
  { name: 'SVRR Government Hospital', city: 'Tirupati', email: 'svrr.tpt@bloodlink.com', phone: '0877-2286666' },
  { name: 'Apollo Hospitals', city: 'Nellore', email: 'apollo.nellore@bloodlink.com', phone: '0861-2367777' },
  { name: 'GSL General Hospital', city: 'Rajahmundry', email: 'gsl.rjy@bloodlink.com', phone: '0883-2484999' },
  { name: 'KIMS - Sunshine', city: 'Kurnool', email: 'kims.kurnool@bloodlink.com', phone: '08518-222444' }
];

console.log('🛰️ SEEDING ANDHRA PRADESH HOSPITAL NETWORK...');

ap_hospitals.forEach(h => {
  try {
    const customPass = `hospital_${h.city.toLowerCase().replace(/\s/g, '')}`;
    const passHash = bcrypt.hashSync(customPass, 10);

    const userRes = db.prepare('INSERT OR IGNORE INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)')
      .run(h.name, h.email, passHash, 'staff', h.phone);
    
    if (userRes.changes > 0) {
      const userId = userRes.lastInsertRowid;
      const hospRes = db.prepare('INSERT INTO hospitals (name, city, address, phone, email, operating_hours) VALUES (?, ?, ?, ?, ?, ?)')
        .run(h.name, h.city, `${h.name}, Main Road, ${h.city}, Andhra Pradesh`, h.phone, h.email, '24/7');
      
      const hospId = hospRes.lastInsertRowid;
      const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
      const stmInventory = db.prepare('INSERT INTO blood_inventory (hospital_id, blood_type, units_available) VALUES (?, ?, ?)');
      
      bloodTypes.forEach(bt => {
        const units = Math.floor(Math.random() * 600) + 100;
        stmInventory.run(hospId, bt, units);
      });

      console.log(`✅ [AP - ${h.city}] Added ${h.name}`);
    } else {
      console.log(`⏩ [AP - ${h.city}] ${h.name} already exists.`);
    }
  } catch (err) {
    console.error(`❌ Error seeding ${h.name}: ${err.message}`);
  }
});

console.log('\n🌟 Andhra Pradesh Network is Live! 🛰️');
process.exit(0);
