'use strict';
const db = require('./server/db/database');
const bcrypt = require('bcryptjs');

const new_hospitals = [
  // ANDHRA PRADESH (Expanded)
  { name: 'Guntur Government Hospital', city: 'Guntur', email: 'ggh.guntur@bloodlink.com', phone: '0863-2223333' },
  { name: 'KIMS - SAVEERA', city: 'Anantapur', email: 'kims.atp@bloodlink.com', phone: '08554-245678' },
  { name: 'Asram Hospital', city: 'Eluru', email: 'asram.eluru@bloodlink.com', phone: '08812-231331' },
  { name: 'MGM Hospital', city: 'Warangal', email: 'mgm.wgl@bloodlink.com', phone: '0870-2425555' },

  // BIHAR
  { name: 'PMCH - Medical College', city: 'Patna', email: 'pmch.patna@bloodlink.com', phone: '0612-2300080' },
  { name: 'IGIMS Hospital', city: 'Patna', email: 'igims.bihar@bloodlink.com', phone: '0612-2297099' },
  { name: 'Paras HMRI', city: 'Patna', email: 'paras.patna@bloodlink.com', phone: '0612-7107777' },
  { name: 'SKMCH - Medical College', city: 'Muzaffarpur', email: 'skmch.muz@bloodlink.com', phone: '0621-2262272' },
  { name: 'ANMMCH Hospital', city: 'Gaya', email: 'anmmch.gaya@bloodlink.com', phone: '0631-2220140' },
  { name: 'JLNMCH Hospital', city: 'Bhagalpur', email: 'jlnmch.bgp@bloodlink.com', phone: '0641-2401077' },
  { name: 'DMCH - Medical College', city: 'Darbhanga', email: 'dmch.dbg@bloodlink.com', phone: '06272-233152' }
];

console.log('🛰️ SEEDING BIHAR & AP HUB EXPANSION...');

new_hospitals.forEach(h => {
  try {
    const customPass = `hospital_${h.city.toLowerCase().replace(/\s/g, '')}`;
    const passHash = bcrypt.hashSync(customPass, 10);

    const userRes = db.prepare('INSERT OR IGNORE INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)')
      .run(h.name, h.email, passHash, 'staff', h.phone);
    
    if (userRes.changes > 0) {
      const userId = userRes.lastInsertRowid;
      const hospRes = db.prepare('INSERT INTO hospitals (name, city, address, phone, email, operating_hours) VALUES (?, ?, ?, ?, ?, ?)')
        .run(h.name, h.city, `${h.name}, Main Road, ${h.city}`, h.phone, h.email, '24/7');
      
      const hospId = hospRes.lastInsertRowid;
      const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
      const stmInventory = db.prepare('INSERT INTO blood_inventory (hospital_id, blood_type, units_available) VALUES (?, ?, ?)');
      
      bloodTypes.forEach(bt => {
        const units = Math.floor(Math.random() * 400) + 100;
        stmInventory.run(hospId, bt, units);
      });

      console.log(`✅ [${h.city}] Added ${h.name} | Pwd: ${customPass}`);
    } else {
      console.log(`⏩ [${h.city}] ${h.name} already exists.`);
    }
  } catch (err) {
    console.error(`❌ Error seeding ${h.name}: ${err.message}`);
  }
});

console.log('\n🌟 Bihar & Andhra Pradesh Network is Syncing! 🛰️');
process.exit(0);
