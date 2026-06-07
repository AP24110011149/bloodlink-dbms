'use strict';
const db = require('./server/db/database');
const bcrypt = require('bcryptjs');

const hospitals = [
  // NORTH
  { name: 'AIIMS', city: 'Delhi', email: 'aiims.delhi@bloodlink.com', phone: '011-26588500' },
  { name: 'Medanta The Medicity', city: 'Gurugram', email: 'medanta.ggn@bloodlink.com', phone: '0124-4141414' },
  { name: 'PGIMER', city: 'Chandigarh', email: 'pgi.chd@bloodlink.com', phone: '0172-2747585' },
  { name: 'SMS Hospital', city: 'Jaipur', email: 'sms.jaipur@bloodlink.com', phone: '0141-2560291' },
  { name: 'SGPGI', city: 'Lucknow', email: 'sgpgi.lko@bloodlink.com', phone: '0522-2668004' },
  
  // SOUTH
  { name: 'NIMHANS', city: 'Bangalore', email: 'nimhans.blr@bloodlink.com', phone: '080-26995000' },
  { name: 'Christian Medical College', city: 'Vellore', email: 'cmc.vellore@bloodlink.com', phone: '0416-2281000' },
  { name: 'Amrita Hospital', city: 'Kochi', email: 'amrita.kochi@bloodlink.com', phone: '0484-2801234' },
  { name: 'Nizam Institute', city: 'Hyderabad', email: 'nims.hyd@bloodlink.com', phone: '040-23489000' },
  { name: 'JIPMER', city: 'Puducherry', email: 'jipmer.pdy@bloodlink.com', phone: '0413-2272380' },
  
  // WEST
  { name: 'Nanavati Max Hospital', city: 'Mumbai', email: 'nanavati.mum@bloodlink.com', phone: '022-26267500' },
  { name: 'Ruby Hall Clinic', city: 'Pune', email: 'ruby.pune@bloodlink.com', phone: '020-26163391' },
  { name: 'Sterling Hospital', city: 'Ahmedabad', email: 'sterling.ahd@bloodlink.com', phone: '079-40011111' },
  { name: 'Manipal Hospital', city: 'Goa', email: 'manipal.goa@bloodlink.com', phone: '0832-3048800' },
  
  // EAST
  { name: 'AMRI Hospital', city: 'Kolkata', email: 'amri.kol@bloodlink.com', phone: '033-66800000' },
  { name: 'AIIMS Bhubaneswar', city: 'Bhubaneswar', email: 'aiims.bbsr@bloodlink.com', phone: '0674-2476789' },
  { name: 'GNRC Hospitals', city: 'Guwahati', email: 'gnrc.guwahati@bloodlink.com', phone: '0361-2227700' },
  { name: 'IGIMS', city: 'Patna', email: 'igims.patna@bloodlink.com', phone: '0612-2297099' },
  
  // CENTRAL
  { name: 'Choithram Hospital', city: 'Indore', email: 'choithram.indore@bloodlink.com', phone: '0731-2470000' },
  { name: 'Bansal Hospital', city: 'Bhopal', email: 'bansal.bhopal@bloodlink.com', phone: '0755-4086000' },
  { name: 'Ramakrishna Care', city: 'Raipur', email: 'care.raipur@bloodlink.com', phone: '0771-3003300' }
];

console.log('🇮🇳 SEEDING ALL-INDIA HOSPITAL NETWORK (25+ NODES)...');

hospitals.forEach(h => {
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
        const units = Math.floor(Math.random() * 800) + 50; // Random stock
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

console.log('\n🌟 BloodLink India Network is Online! 🇮🇳');
process.exit(0);
