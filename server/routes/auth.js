'use strict';
/* ============================================================
   BLOODLINK — AUTH ROUTES (Supabase Cloud — No SQLite)
   ============================================================ */
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const passport = require('passport');

const supabase = require('../db/supabaseClient');
const { authenticate } = require('../middleware/auth');
const { sendWelcomeEmail } = require('../services/emailService');

const JWT_SECRET = process.env.JWT_SECRET || 'bloodlink_secret_key_2026';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// ---- PASSPORT SERIALIZATION ----
passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  const { data: user } = await supabase.from('users').select('id, name, email, role, is_active').eq('id', id).single();
  done(null, user);
});

// ---- REGISTER ----
router.post('/register', async (req, res) => {
  const { name, email, password, role = 'donor', phone, bloodType, dob, gender, city } = req.body;
  if (!name || !email || !password) return res.status(400).json({ success: false, error: 'Name, email and password are required' });

  const allowedRoles = ['donor', 'patient'];
  if (!allowedRoles.includes(role)) return res.status(403).json({ success: false, error: 'Unauthorized role selection' });

  try {
    const { data: existing } = await supabase.from('users').select('id').eq('email', email).maybeSingle();
    if (existing) return res.status(400).json({ success: false, error: 'Email already registered' });

    const passwordHash = bcrypt.hashSync(password, 10);
    const { data: newUser, error: regError } = await supabase.from('users').insert([{
      name, email, phone: phone || null, password_hash: passwordHash, role,
      display_name: name.split(' ')[0], onboarding_complete: 1
    }]).select().single();

    if (regError) throw regError;

    if (role === 'donor' && newUser) {
      await supabase.from('donors').insert([{ user_id: newUser.id, blood_type: bloodType || 'O+', city: city || null }]);
    }

    const token = jwt.sign({ id: newUser.id, role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    sendWelcomeEmail({ name, email, role })
      .then(() => supabase.from('users').update({ welcome_sent: 1 }).eq('id', newUser.id))
      .catch(err => console.error('Welcome email failed:', err.message));

    res.status(201).json({ success: true, token, user: { id: newUser.id, name, email, role, onboarding_complete: 1, display_name: name } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ---- LOGIN ----
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ success: false, error: 'Email and password are required' });

  try {
    const { data: user, error: lError } = await supabase.from('users').select('*').eq('email', email).maybeSingle();
    if (lError || !user) return res.status(401).json({ success: false, error: 'Invalid credentials' });
    if (!user.is_active) return res.status(403).json({ success: false, error: 'Account deactivated' });

    const valid = bcrypt.compareSync(password, user.password_hash);
    if (!valid) return res.status(401).json({ success: false, error: 'Invalid credentials' });

    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    // Auto-complete onboarding
    let onboardingComplete = user.onboarding_complete;
    let displayName = user.display_name || user.name;
    if (!onboardingComplete && user.name) {
      await supabase.from('users').update({ onboarding_complete: 1, display_name: user.name }).eq('id', user.id);
      onboardingComplete = 1;
    }

    // Fetch hospital name for staff
    let hospitalName = null;
    if ((user.role === 'staff' || user.role === 'admin') && user.hospital_id) {
      const { data: hosp } = await supabase.from('hospitals').select('name').eq('id', user.hospital_id).single();
      if (hosp) hospitalName = hosp.name;
    }

    // Send welcome email on first login
    if (!user.welcome_sent) {
      sendWelcomeEmail({ name: user.name, email: user.email, role: user.role })
        .then(() => supabase.from('users').update({ welcome_sent: 1 }).eq('id', user.id))
        .catch(err => console.error('Login Welcome email failed:', err.message));
    }

    res.json({
      success: true, token,
      user: {
        id: user.id, name: user.name, email: user.email, role: user.role,
        hospital_id: user.hospital_id, hospital_name: hospitalName,
        onboarding_complete: onboardingComplete, display_name: displayName,
        phone: user.phone, city: user.city, blood_type: user.blood_type
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ---- PROFILE / ME ----
router.get('/me', authenticate, async (req, res) => {
  const { data: user } = await supabase.from('users').select('id, name, email, phone, role, is_active, created_at, onboarding_complete, city, blood_type').eq('id', req.user.id).single();
  res.json({ success: true, user });
});

// ---- PROFILE UPDATE ----
router.put('/profile', authenticate, async (req, res) => {
  try {
    const { name, phone, city, blood_type, emergency_contact_name, emergency_contact_phone } = req.body;
    const updates = {};
    if (name) updates.name = name;
    if (phone) updates.phone = phone;
    if (city) updates.city = city;
    if (blood_type) updates.blood_type = blood_type;
    if (emergency_contact_name) updates.emergency_contact_name = emergency_contact_name;
    if (emergency_contact_phone) updates.emergency_contact_phone = emergency_contact_phone;
    await supabase.from('users').update(updates).eq('id', req.user.id);
    res.json({ success: true, message: 'Profile updated' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ---- CHANGE PASSWORD ----
router.post('/change-password', authenticate, async (req, res) => {
  try {
    const { currentPassword, newPassword, password } = req.body;
    const targetPassword = newPassword || password;
    if (!targetPassword || targetPassword.length < 4) return res.status(400).json({ success: false, error: 'Password must be at least 4 characters' });

    if (currentPassword) {
      const { data: user } = await supabase.from('users').select('password_hash').eq('id', req.user.id).single();
      if (!bcrypt.compareSync(currentPassword, user.password_hash)) return res.status(401).json({ success: false, error: 'Current password incorrect' });
    }

    const passwordHash = bcrypt.hashSync(targetPassword, 10);
    await supabase.from('users').update({ password_hash: passwordHash }).eq('id', req.user.id);
    res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ---- SWITCH TO DONOR ----
router.post('/switch-to-donor', authenticate, async (req, res) => {
  try {
    const { data: user } = await supabase.from('users').select('*').eq('id', req.user.id).single();
    if (user.role === 'donor') return res.status(400).json({ success: false, error: 'Already a donor' });
    await supabase.from('users').update({ role: 'donor' }).eq('id', req.user.id);
    const { data: donor } = await supabase.from('donors').select('id').eq('user_id', req.user.id).maybeSingle();
    if (!donor) await supabase.from('donors').insert([{ user_id: req.user.id, blood_type: user.blood_type || 'O+', city: user.city || 'Unknown' }]);
    res.json({ success: true, message: 'Role switched to Donor.' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ---- COMPLETE ONBOARDING ----
router.post('/complete-onboarding', authenticate, async (req, res) => {
  try {
    const { displayName, onboardingAnswer } = req.body;
    if (!displayName || displayName.trim().length === 0) return res.status(400).json({ success: false, error: 'Please provide a valid name' });

    const { data: user } = await supabase.from('users').select('onboarding_complete, welcome_sent, email, role').eq('id', req.user.id).single();
    if (user.onboarding_complete) return res.status(403).json({ success: false, error: 'Onboarding already complete' });

    await supabase.from('users').update({ display_name: displayName.trim(), onboarding_answer: onboardingAnswer || 'Standard User', onboarding_complete: 1 }).eq('id', req.user.id);

    if (!user.welcome_sent) {
      sendWelcomeEmail({ name: displayName.trim(), email: user.email, role: user.role })
        .then(() => supabase.from('users').update({ welcome_sent: 1 }).eq('id', req.user.id))
        .catch(err => console.error('Delayed Welcome email failed:', err.message));
    }

    res.json({ success: true, message: `Identity confirmed as "${displayName}"! Welcome aboard.` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
