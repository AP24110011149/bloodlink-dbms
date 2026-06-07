'use strict';
/* ============================================================
   BLOODLINK — DATABASE SEED (Dynamic Sync Version)
   Populates realistic data for all tables with dynamic ID mapping
   ============================================================ */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const bcrypt = require('bcryptjs');
const db = require('./database');

console.log('🌱 Seeding BloodLink database (Dynamic Sync)...');

// ---- CLEAR EXISTING DATA ----
db.exec(`
  DELETE FROM audit_logs; 
  DELETE FROM rewards; 
  DELETE FROM notifications;
  DELETE FROM appointments; 
  DELETE FROM donations; 
  DELETE FROM blood_requests;
  DELETE FROM blood_expiry; 
  DELETE FROM blood_inventory;
  DELETE FROM donors; 
  DELETE FROM users;
  DELETE FROM hospitals;
`);

// ---- HOSPITALS ----
const hospitalData = [
  { name: 'AIIMS New Delhi', address: 'Sri Aurobindo Marg, Ansari Nagar', city: 'Delhi', state: 'Delhi', lat: 28.5672, lng: 77.2100, phone: '+91-11-2659-3000', email: 'bloodbank@aiims.edu', operating_hours: '24/7' },
  { name: 'Apollo Hospitals Chennai', address: '21 Greams Lane, Off Greams Road', city: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2707, phone: '+91-44-2829-3333', email: 'bloodbank@apollochennai.com', operating_hours: '24/7' },
  { name: 'NRI General Hospital', address: 'Mangalagiri Rd, Chinakakani', city: 'Guntur', state: 'Andhra Pradesh', lat: 16.4256, lng: 80.5510, phone: '+91-863-234-4001', email: 'bloodbank@nrihospitals.com', operating_hours: '24/7' },
  { name: 'Manipal Hospital Vijayawada', address: 'Tadepalle', city: 'Vijayawada', state: 'Andhra Pradesh', lat: 16.4886, lng: 80.6094, phone: '+91-866-222-3333', email: 'bloodbank@manipalvjw.com', operating_hours: '24/7' },
  { name: 'Ramesh Hospitals', address: 'Near Loyala Gardens', city: 'Vijayawada', state: 'Andhra Pradesh', lat: 16.5164, lng: 80.6425, phone: '+91-866-247-2472', email: 'bloodbank@rameshhospitals.com', operating_hours: '24/7' },
  { name: 'Capital City Medical Center', address: 'Near SRM University', city: 'Amaravathi', state: 'Andhra Pradesh', lat: 16.4444, lng: 80.4999, phone: '+91-863-123-4567', email: 'bloodbank@amaravathi.com', operating_hours: '24/7' },
  { name: 'Max Super Speciality Mumbai', address: '1, Dr. Balabhai Nanavati Marg', city: 'Mumbai', state: 'Maharashtra', lat: 19.0760, lng: 72.8777, phone: '+91-22-6740-2222', email: 'bloodbank@maxmumbai.com', operating_hours: '24/7' },
  { name: 'PGI Chandigarh', address: 'Sector 12, Chandigarh', city: 'Chandigarh', state: 'Punjab', lat: 30.7333, lng: 76.7794, phone: '+91-172-274-6018', email: 'bloodbank@pgimer.edu.in', operating_hours: '24/7' },
  { name: 'JIPMER Puducherry', address: 'Dhanvantari Nagar, Gorimedu', city: 'Puducherry', state: 'Puducherry', lat: 11.9416, lng: 79.8083, phone: '+91-413-229-6000', email: 'bloodbank@jipmer.edu.in', operating_hours: '24/7' },
];

const insertHospital = db.prepare(`
  INSERT INTO hospitals (name, address, city, state, lat, lng, phone, email, operating_hours)
  VALUES (@name, @address, @city, @state, @lat, @lng, @phone, @email, @operating_hours)
`);

const hIds = hospitalData.map(h => insertHospital.run(h).lastInsertRowid);
console.log(`✅ ${hIds.length} hospitals seeded (IDs: ${hIds.join(',')})`);

// ---- BLOOD INVENTORY ----
const rawInventory = [
  { 'A+':450,'A-':120,'B+':80,'B-':12,'O+':600,'O-':30,'AB+':200,'AB-':45 },
  { 'A+':310,'A-':85,'B+':45,'B-':8,'O+':520,'O-':22,'AB+':130,'AB-':28 },
  { 'A+':280,'A-':60,'B+':90,'B-':5,'O+':410,'O-':18,'AB+':95,'AB-':20 },
  { 'A+':520,'A-':130,'B+':110,'B-':15,'O+':680,'O-':40,'AB+':220,'AB-':50 },
  { 'A+':190,'A-':45,'B+':35,'B-':10,'O+':290,'O-':14,'AB+':80,'AB-':18 },
  { 'A+':160,'A-':35,'B+':25,'B-':6,'O+':220,'O-':8,'AB+':65,'AB-':12 },
  { 'A+':380,'A-':90,'B+':60,'B-':9,'O+':480,'O-':25,'AB+':150,'AB-':35 },
  { 'A+':250,'A-':55,'B+':40,'B-':7,'O+':330,'O-':12,'AB+':100,'AB-':22 },
];
const insertInv = db.prepare(`INSERT OR REPLACE INTO blood_inventory (hospital_id, blood_type, units_available) VALUES (?, ?, ?)`);
hIds.forEach((hid, idx) => {
  const types = rawInventory[idx] || {};
  Object.entries(types).forEach(([bt, units]) => insertInv.run(hid, bt, units));
});
console.log('✅ Blood inventory seeded');

// ---- BLOOD EXPIRY ----
const insertExpiry = db.prepare(`INSERT INTO blood_expiry (hospital_id, blood_type, units, expiry_date, bag_id) VALUES (@hospital_id, @blood_type, @units, @expiry_date, @bag_id)`);
const sampleExpiry = [
  { blood_type: 'O-', units: 15, bag_id: 'BAG-O-001' },
  { blood_type: 'B-', units: 8, bag_id: 'BAG-B-002' }
];
sampleExpiry.forEach((e, i) => {
  insertExpiry.run({
    ...e,
    hospital_id: hIds[i % hIds.length],
    expiry_date: new Date(Date.now() + 2*24*60*60*1000).toISOString().split('T')[0]
  });
});
console.log('✅ Blood expiry data seeded');

// ---- USERS ----
const hash = pwd => bcrypt.hashSync(pwd, 10);
const rawUsers = [
  { name: 'System Admin', email: 'admin@bloodlink.com', phone: '+91 99000 00001', role: 'admin', goal: 'Visionary Volunteer' },
  { name: 'Dr. Deepak Kapoor', email: 'staff@bloodlink.com', phone: '+91 99000 00002', role: 'staff', hospital_id: hIds[0], goal: 'Visionary Volunteer' },
  { name: 'Rahul Sharma', email: 'donor@bloodlink.com', phone: '+91 98765 43210', role: 'donor', goal: 'Heroic Donor' },
  { name: 'Vivek', email: 'patient@bloodlink.com', phone: '+91 90000 12345', role: 'patient', goal: 'Hopeful Patient' },
  { name: 'Ananya Nair', email: 'ananya@demo.com', phone: '+91 90001 11111', role: 'donor', goal: 'Heroic Donor' },
  { name: 'Vikram Singh', email: 'vikram@demo.com', phone: '+91 90002 22222', role: 'donor', goal: 'Heroic Donor' }
];
const insertUser = db.prepare(`INSERT INTO users (name, email, phone, password_hash, role, hospital_id, onboarding_complete, display_name, onboarding_answer) VALUES (@name, @email, @phone, @pass, @role, @hospital_id, 1, @name, @goal)`);
const userIds = rawUsers.map(u => insertUser.run({ ...u, pass: hash(u.role + '123'), hospital_id: u.hospital_id || null }).lastInsertRowid);
console.log('✅ Users seeded');

// ---- DONORS ----
const insertDonor = db.prepare(`INSERT INTO donors (user_id, blood_type, dob, gender, city, last_donation_date, points, badge_tier, total_donations) VALUES (@user_id, @blood_type, @dob, @gender, @city, @last_donation_date, @points, @badge_tier, @total_donations)`);
const d1Id = insertDonor.run({ user_id: userIds[2], blood_type: 'O+', dob: '1992-05-14', gender: 'Male', city: 'Delhi', last_donation_date: '2026-01-10', points: 2400, badge_tier: 'Gold', total_donations: 12 }).lastInsertRowid;
const d2Id = insertDonor.run({ user_id: userIds[4], blood_type: 'AB+', dob: '1995-08-22', gender: 'Female', city: 'Mumbai', last_donation_date: '2026-02-15', points: 400, badge_tier: 'Bronze', total_donations: 2 }).lastInsertRowid;
console.log('✅ Donors seeded');

// ---- BLOOD REQUESTS ----
const insertRequest = db.prepare(`
  INSERT INTO blood_requests (patient_user_id, patient_name, contact_name, phone, blood_type, units_needed, urgency, purpose, hospital_id, city, status, broadcast, matched_donors)
  VALUES (@patient_user_id, @patient_name, @contact_name, @phone, @blood_type, @units_needed, @urgency, @purpose, @hospital_id, @city, @status, @broadcast, @matched_donors)
`);
insertRequest.run({ patient_user_id: userIds[3], patient_name: 'Vivek', contact_name: 'Vivek', phone: '+91 90000 12345', blood_type: 'B-', units_needed: 2, urgency: 'critical', purpose: 'Accident/Trauma', hospital_id: hIds[1], city: 'Chennai', status: 'Pending', broadcast: 1, matched_donors: 14 });
console.log('✅ Blood requests seeded');

// ---- APPOINTMENTS ----
const insertAppt = db.prepare(`INSERT INTO appointments (donor_id, hospital_id, appointment_date, appointment_time, status) VALUES (?, ?, ?, ?, ?)`);
insertAppt.run(d1Id, hIds[0], new Date().toISOString().split('T')[0], '10:30 AM', 'confirmed');
console.log('✅ Appointments seeded');

console.log('\n🩸 BloodLink database seeded successfully with DYNAMIC SYNC!');
console.log('👤 Staff: staff@bloodlink.com / staff123 (Linked to AIIMS)');
