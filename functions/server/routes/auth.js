'use strict';
/* ============================================================
   BLOODLINK — AUTH ROUTES (Secured & Google Auth)
   ============================================================ */
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const passport = require('passport');

const db = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { sendWelcomeEmail } = require('../services/emailService');


const JWT_SECRET = process.env.JWT_SECRET || 'bloodlink_secret_key_2026';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// ---- PASSPORT SERIALIZATION ----
passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser((id, done) => {
  const user = db.prepare('SELECT id, name, email, role, is_active FROM users WHERE id = ?').get(id);
  done(null, user);
});



// ---- ROUTES ----



router.post('/register', async (req, res) => {
  const { name, email, password, role = 'donor', phone, bloodType, dob, gender, city, captchaToken } = req.body;



  if (!name || !email || !password) return res.status(400).json({ success: false, error: 'Name, email and password are required' });

  // Security: Only allow Donor or Patient roles to be registered publicly
  const allowedRoles = ['donor', 'patient'];
  if (!allowedRoles.includes(role)) {
    return res.status(403).json({ success: false, error: 'Unauthorized role selection' });
  }

  try {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) return res.status(400).json({ success: false, error: 'Email already registered' });

    const passwordHash = bcrypt.hashSync(password, 10);
    // Auto-complete onboarding for manual registration too
    const onboardingAnswer = role === 'donor' ? 'Heroic Donor' : 'Hopeful Patient';
    
    const result = db.prepare('INSERT INTO users (name, email, phone, password_hash, role, onboarding_complete, display_name, onboarding_answer, city, blood_type) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)')
      .run(name, email, phone || null, passwordHash, role, name, onboardingAnswer, city || null, bloodType || null);

    const userId = result.lastInsertRowid;

    // Create profile based on role
    if (role === 'donor') {
      db.prepare('INSERT INTO donors (user_id, blood_type, dob, gender, city) VALUES (?, ?, ?, ?, ?)')
        .run(userId, bloodType || null, dob || null, gender || null, city || null);
    }

    const token = jwt.sign({ id: userId, role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    
    // Send Welcome Email immediately
    sendWelcomeEmail({ 
        name: name, 
        email: email, 
        role: role 
    }).then(() => db.prepare("UPDATE users SET welcome_sent = 1 WHERE id = ?").run(userId))
      .catch(err => console.error('Register Welcome email failed:', err.message));

    res.status(201).json({ success: true, token, user: { id: userId, name, email, role, onboarding_complete: 1, display_name: name, onboarding_answer: onboardingAnswer, phone: phone || null, city: city || null, blood_type: bloodType || null } });

    db.prepare("INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, 'REGISTER', 'users', ?, ?)")
      .run(userId, userId, `User ${email} registered as ${role}`);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Standard Login
router.post('/login', async (req, res) => {
  const { email, password, captchaToken } = req.body;
  


  if (!email || !password) return res.status(400).json({ success: false, error: 'Email and password are required' });

  try {
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !user.is_active) return res.status(401).json({ success: false, error: 'Invalid credentials or account suspended' });

    if (!bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    
    // Auto-complete onboarding for existing users during standard login
    let onboardingComplete = user.onboarding_complete;
    let displayName = user.display_name || user.name;
    let onboardingAnswer = user.onboarding_answer;

    if (!onboardingComplete && user.name) {
      onboardingAnswer = user.role === 'donor' ? 'Heroic Donor' : (user.role === 'patient' ? 'Hopeful Patient' : 'Visionary Volunteer');
      db.prepare("UPDATE users SET onboarding_complete = 1, display_name = ?, onboarding_answer = ? WHERE id = ?")
        .run(user.name, onboardingAnswer, user.id);
      onboardingComplete = 1;
      displayName = user.name;
    }

    // Welcome Email Trigger (First Login)
    if (!user.welcome_sent) {
      sendWelcomeEmail({ name: user.name, email: user.email, role: user.role })
        .then(() => db.prepare("UPDATE users SET welcome_sent = 1 WHERE id = ?").run(user.id))
        .catch(err => console.error('Login Welcome email failed:', err.message));
    }


    // Fetch hospital details if staff/admin
    let hospitalName = null;
    if (user.role === 'staff' || user.role === 'admin') {
        const hosp = db.prepare('SELECT name FROM hospitals WHERE id = ?').get(user.hospital_id);
        if (hosp) hospitalName = hosp.name;
    }

    res.json({ 
      success: true, 
      token, 
      user: { 
        id: user.id, 
        name: user.name, 
        email: user.email, 
        role: user.role,
        hospital_id: user.hospital_id,
        hospital_name: hospitalName,
        onboarding_complete: onboardingComplete,
        onboarding_answer: onboardingAnswer,
        display_name: displayName,
        phone: user.phone,
        city: user.city,
        blood_type: user.blood_type,
        emergency_contact_name: user.emergency_contact_name,
        emergency_contact_phone: user.emergency_contact_phone
      } 
    });

    // Record LOGIN in audit trail — use hospital_id for staff so hospital dashboard captures it
    const auditEntityId = (user.role === 'staff' || user.role === 'admin') && user.hospital_id ? user.hospital_id : user.id;
    db.prepare("INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, 'LOGIN', 'users', ?, ?)")
      .run(user.id, auditEntityId, `User ${email} logged in at ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Profile / Me
router.get('/me', authenticate, (req, res) => {
  const user = db.prepare('SELECT id, name, email, phone, role, is_active, created_at, onboarding_complete, onboarding_answer, city, blood_type, emergency_contact_name, emergency_contact_phone FROM users WHERE id = ?').get(req.user.id);
  res.json({ success: true, user });
});

// Generic Profile Update (Shared for all roles)
router.put('/profile', authenticate, (req, res) => {
  try {
    const { name, phone, city, blood_type, emergency_contact_name, emergency_contact_phone } = req.body;
    db.prepare("UPDATE users SET name = COALESCE(?, name), phone = COALESCE(?, phone), city = COALESCE(?, city), blood_type = COALESCE(?, blood_type), emergency_contact_name = COALESCE(?, emergency_contact_name), emergency_contact_phone = COALESCE(?, emergency_contact_phone), updated_at = datetime('now') WHERE id = ?").run(name || null, phone || null, city || null, blood_type || null, emergency_contact_name || null, emergency_contact_phone || null, req.user.id);
    res.json({ success: true, message: 'Identity credentials updated' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Password Update
router.post('/change-password', authenticate, (req, res) => {
  try {
    const { currentPassword, newPassword, password } = req.body;
    const targetPassword = newPassword || password;

    if (!targetPassword || targetPassword.length < 4) {
      return res.status(400).json({ success: false, error: 'Password must be at least 4 characters' });
    }

    // Optional: Verify current password if provided
    if (currentPassword) {
      const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
      if (!bcrypt.compareSync(currentPassword, user.password_hash)) {
        return res.status(401).json({ success: false, error: 'Current password incorrect' });
      }
    }

    const passwordHash = bcrypt.hashSync(targetPassword, 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, req.user.id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, 'PASSWORD_CHANGE', 'users', ?, ?)")
      .run(req.user.id, req.user.id, `Password updated by user`);
    
    res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Role Switch (New: Allows patient to become donor)
router.post('/switch-to-donor', authenticate, (req, res) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (user.role === 'donor') return res.status(400).json({ success: false, error: 'Already a donor' });

    db.prepare("UPDATE users SET role = 'donor' WHERE id = ?").run(req.user.id);
    
    // Ensure donor profile exists
    const donor = db.prepare('SELECT id FROM donors WHERE user_id = ?').get(req.user.id);
    if (!donor) {
      db.prepare('INSERT INTO donors (user_id, name, city, points, badge_tier) VALUES (?, ?, ?, ?, ?)')
        .run(req.user.id, user.name, user.city || 'Unknown', 0, 'None');
    }

    res.json({ success: true, message: 'Welcome to the life-savers team! Role switched to Donor.' });

    db.prepare("INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, 'ROLE_SWITCH', 'users', ?, ?)")
      .run(req.user.id, req.user.id, `User ${user.email} switched from ${user.role} to donor`);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Identity Lock (Permanent Name Setting)
router.post('/complete-onboarding', authenticate, async (req, res) => {
  try {
    const { displayName, onboardingAnswer, captchaToken } = req.body;
    


    if (!displayName || displayName.trim().length === 0) {
      return res.status(400).json({ success: false, error: 'Please provide a valid name' });
    }

    const user = db.prepare('SELECT onboarding_complete FROM users WHERE id = ?').get(req.user.id);
    if (user.onboarding_complete) {
      return res.status(403).json({ success: false, error: 'Onboarding already complete' });
    }

    db.prepare("UPDATE users SET display_name = ?, onboarding_answer = ?, onboarding_complete = 1 WHERE id = ?")
      .run(displayName.trim(), onboardingAnswer || 'Standard User', req.user.id);

    // FETCH UPDATED USER FOR EMAIL
    const updatedUser = db.prepare('SELECT name, email, role, welcome_sent FROM users WHERE id = ?').get(req.user.id);

    // Send Welcome Email now that we have the custom display name
    if (!updatedUser.welcome_sent) {
      sendWelcomeEmail({ 
          name: displayName.trim(), 
          email: updatedUser.email, 
          role: updatedUser.role 
      }).then(() => db.prepare("UPDATE users SET welcome_sent = 1 WHERE id = ?").run(req.user.id))
        .catch(err => console.error('Delayed Welcome email failed:', err.message));
    }

    res.json({ success: true, message: `Identity confirmed as "${displayName}"! Welcome aboard.` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
