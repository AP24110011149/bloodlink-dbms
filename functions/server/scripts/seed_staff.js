'use strict';
/**
 * BLOODLINK — STAFF IDENTITY SEEDER
 * Purges login ghosts by creating authorized staff accounts for seeded hospitals.
 */
const db = require('../db/database');
const bcrypt = require('bcryptjs');

async function seedStaff() {
    console.log("🛠️  INITIATING STAFF IDENTITY INFUSION...");
    
    const passwordHash = bcrypt.hashSync('hospital123', 10);
    
    // 1. Get some hospitals to link to
    const hospitals = db.prepare("SELECT id, name, city FROM hospitals LIMIT 10").all();
    
    if (hospitals.length === 0) {
        console.error("❌ ERROR: No hospitals found in registry. Run seed_hospitals.js first.");
        return;
    }

    const insertUser = db.prepare(`
        INSERT OR IGNORE INTO users (name, email, password_hash, role, hospital_id, onboarding_complete)
        VALUES (?, ?, ?, ?, ?, 1)
    `);

    console.log(`📡 Authorizing staff for ${hospitals.length} institutions...`);

    // Standard Staff Accounts
    hospitals.forEach(h => {
        const staffEmail = h.name.toLowerCase().replace(/\s/g, '') + "@bloodlink.com";
        const staffName = `${h.name} Staff`;
        
        insertUser.run(staffName, staffEmail, passwordHash, 'staff', h.id);
        console.log(`✅ Authorized: ${staffEmail} [Hospital: ${h.name}]`);
    });

    // BACKDOOR TEST CREDENTIALS (As requested)
    insertUser.run("Apollo Command", "apollo@hospital.com", passwordHash, 'staff', hospitals[0].id);
    insertUser.run("Admin Command", "staff@hospital.com", passwordHash, 'staff', hospitals[1].id);

    console.log("\n✨ STAFF IDENTITY INFUSION COMPLETE. GHOSTS PURGED. ✨");
}

seedStaff().catch(err => {
    console.error("❌ CRITICAL ERROR IN SEEDER:", err.message);
});
