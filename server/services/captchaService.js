'use strict';
// Using native global fetch (Node 18+)

/**
 * Verify Google reCAPTCHA v2 token
 */
async function verifyCaptcha(token) {
  // AUTO-BYPASS FOR DEVELOPMENT
  if (process.env.NODE_ENV === 'development') {
    console.log('🛡️ Dev Mode: Bypassing reCAPTCHA verification for local testing.');
    return true;
  }

  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) {
    console.warn('⚠️ reCAPTCHA secret key missing in .env. Skipping verification.');
    return true;
  }

  if (!token) return false;

  try {
    const response = await fetch(`https://www.google.com/recaptcha/api/siteverify?secret=${secret}&response=${token}`, {
      method: 'POST'
    });
    const data = await response.json();
    return data.success;
  } catch (err) {
    console.error('❌ Captcha Verification Error:', err.message);
    return false;
  }
}

module.exports = { verifyCaptcha };
