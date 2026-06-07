'use strict';
const db = require('./server/db/database');
const bcrypt = require('bcryptjs');

const real_hospitals = [
  // ANDHRA PRADESH - REAL DATA
  { name: 'KGH (King George Hospital)', city: 'Visakhapatnam', address: 'Maharani Peta, Visakhapatnam, AP 530002', phone: '0891-2564891', email: 'kgh@ap.gov.in' },
  { name: 'Government General Hospital', city: 'Vijayawada', address: 'Hanumanpet, Vijayawada, AP 520003', phone: '0866-2576355', email: 'ggh.vij@ap.gov.in' },
  { name: 'SVRR Hospital', city: 'Tirupati', address: 'Alipiri Road, Tirupati, AP 517501', phone: '0877-2286666', email: 'svrr.tpt@ap.gov.in' },
  { name: 'Seven Hills Hospital', city: 'Visakhapatnam', address: 'Rockdale Layout, Waltair Main Rd, Vizag', phone: '0891-2708090', email: 'info@sevenhillshospital.com' },
  { name: 'PINNACLE Hospital', city: 'Visakhapatnam', address: 'Health City, Chinagadila, Vizag', phone: '0891-2262999', email: 'vizag@pinnaclehospitals.com' },

  // BIHAR - REAL DATA
  { name: 'PMCH (Patna Medical College)', city: 'Patna', address: 'Ashok Rajpath, Patna, Bihar 800004', phone: '0612-2300080', email: 'principal@patnamedicalcollege.ac.in' },
  { name: 'IGIMS', city: 'Patna', address: 'Sheikhpura, Patna, Bihar 800014', phone: '0612-2297099', email: 'director@igims.org' },
  { name: 'Nalanda Medical College', city: 'Patna', address: 'Kankarbagh, Patna, Bihar 800007', phone: '0612-2354828', email: 'nmch@bihar.gov.in' },
  { name: 'SKMCH Hospital', city: 'Muzaffarpur', address: 'Umanagar, Muzaffarpur, Bihar 842004', phone: '0621-2262111', email: 'skmch.muz@bihar.gov.in' }
];

console.log('🏁 UPDATING LIVE NETWORK WITH REAL-WORLD DATA...');

real_hospitals.forEach(h => {
  try {
    const customPass = `hospital_${h.city.toLowerCase().replace(/\s/g, '')}`;
    const passHash = bcrypt.hashSync(customPass, 10);

    // Update if exists, or insert
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(h.email);
    let userId;
    if (user) {
        userId = user.id;
    } else {
        const res = db.prepare('INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)')
            .run(h.name, h.email, passHash, 'staff', h.phone);
        userId = res.lastInsertRowid;
    }

    // Replace hospital data
    db.prepare('DELETE FROM hospitals WHERE email = ?').run(h.email);
    const hospRes = db.prepare('INSERT INTO hospitals (name, city, address, phone, email, operating_hours) VALUES (?, ?, ?, ?, ?, ?)')
      .run(h.name, h.city, h.address, h.phone, h.email, '24/7');
    
    const hospId = hospRes.lastInsertRowid;
    const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
    const stmInventory = db.prepare('INSERT INTO blood_inventory (hospital_id, blood_type, units_available) VALUES (?, ?, ?)');
    bloodTypes.forEach(bt => stmInventory.run(hospId, bt, Math.floor(Math.random() * 500) + 50));

    console.log(`📡 REAL-DATA ONLINE: ${h.name} (${h.city})`);
  } catch (err) {
    console.error(`❌ Error updating ${h.name}: ${err.message}`);
  }
});

console.log('✨ Real-World Sync Complete!');
process.exit(0);
