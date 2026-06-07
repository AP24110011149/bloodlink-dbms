'use strict';
/* ============================================================
   BLOODLINK — AUTH MIDDLEWARE (Supabase Cloud — No SQLite)
   ============================================================ */
const jwt = require('jsonwebtoken');
const supabase = require('../db/supabaseClient');

const JWT_SECRET = process.env.JWT_SECRET || 'bloodlink_secret_key_2026';

// Verify JWT token
const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'No token provided. Please sign in.' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const { data: user } = await supabase.from('users').select('id, name, email, role, is_active, hospital_id').eq('id', decoded.id).single();
    if (!user) return res.status(401).json({ success: false, error: 'User not found' });
    if (!user.is_active) return res.status(403).json({ success: false, error: 'Account is suspended' });
    req.user = user;
    next();
  } catch (err) {
    console.warn(`🔒 Auth Failure: ${err.message}`);
    return res.status(401).json({ success: false, error: 'Invalid or expired token. Please sign in again.' });
  }
};

// Require specific roles
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) {
    return res.status(403).json({ success: false, error: `Access denied. Required role: ${roles.join(' or ')}` });
  }
  next();
};

// Optional auth (doesn't fail, just sets req.user if valid)
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return next();
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const { data: user } = await supabase.from('users').select('id, name, email, role, hospital_id').eq('id', decoded.id).single();
    req.user = user;
  } catch {}
  next();
};

module.exports = { authenticate, requireRole, optionalAuth };
