'use strict';
require('dotenv').config();

/* ============================================================
   BLOODLINK — MULTI-ACCOUNT EMAILJS SERVICE (FINALIZED)
   Verified against user dashboard screenshots.
   ============================================================ */

// ACCOUNT 1 (Welcome & Appointments)
const SERVICE_ID_1 = process.env.EMAILJS_SERVICE_ID || '';
const PUBLIC_KEY_1 = process.env.EMAILJS_PUBLIC_KEY || '';
const PRIVATE_KEY_1 = process.env.EMAILJS_PRIVATE_KEY || '';
const WELCOME_TEMPLATE_ID = process.env.EMAILJS_WELCOME_TEMPLATE_ID || '';
const APPOINTMENT_TEMPLATE_ID = process.env.EMAILJS_APPOINTMENT_TEMPLATE_ID || '';

// ACCOUNT 2 (Request Approvals)
const SERVICE_ID_2 = process.env.EMAILJS_SERVICE_ID_2 || '';
const PUBLIC_KEY_2 = process.env.EMAILJS_PUBLIC_KEY_2 || '';
const PRIVATE_KEY_2 = process.env.EMAILJS_PRIVATE_KEY_2 || '';
const APPROVAL_TEMPLATE_ID = process.env.EMAILJS_APPROVAL_TEMPLATE_ID || '';

/**
 * Core send function for EmailJS REST API
 */
const sendEmailJS = async (serviceId, templateId, publicKey, privateKey, templateParams) => {
  if (!serviceId || !templateId || !publicKey) {
    console.warn('⚠️ [EMAIL] Missing configuration for template:', templateId, '. Skipping send.');
    return { success: true, simulated: true };
  }

  try {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        accessToken: privateKey,
        template_params: templateParams
      })
    });

    if (response.ok) {
      console.log(`✅ EmailJS: ${templateId} successfully sent!`);
      return { success: true };
    } else {
      const errorText = await response.text();
      console.error(`❌ EmailJS API Error: ${errorText}`);
      return { success: false, error: errorText };
    }
  } catch (err) {
    console.error(`❌ EmailJS Network Error: ${err.message}`);
    return { success: false, error: err.message };
  }
};

/**
 * 1️⃣ WELCOME EMAIL (Account 1)
 */
const sendWelcomeEmail = (user) => {
  return sendEmailJS(SERVICE_ID_1, WELCOME_TEMPLATE_ID, PUBLIC_KEY_1, PRIVATE_KEY_1, {
    to_name: user.name,
    to_email: user.email,
    name: "BloodLink Team",
    email: "welcome@bloodlink.com"
  });
};

/**
 * 2️⃣ APPOINTMENT CONFIRMATION (Account 1)
 */
const sendAppointmentConfirmation = (user, hospitalName, date, time) => {
  return sendEmailJS(SERVICE_ID_1, APPOINTMENT_TEMPLATE_ID, PUBLIC_KEY_1, PRIVATE_KEY_1, {
    to_name: user.name,
    to_email: user.email,
    name: "BloodLink Appointments",
    email: "appointments@bloodlink.com",
    hospital_name: hospitalName,
    date: date,
    time: time
  });
};

/**
 * 3️⃣ REQUEST APPROVAL ALERT (Account 2)
 */
const sendRequestApprovalAlert = (user, request) => {
  return sendEmailJS(SERVICE_ID_2, APPROVAL_TEMPLATE_ID, PUBLIC_KEY_2, PRIVATE_KEY_2, {
    to_name: user.name,
    to_email: user.email,
    name: "BloodLink Medical Team",
    email: "medical@bloodlink.com",
    blood_type: request.blood_type,
    units: request.units_needed || request.units || 0
  });
};

/**
 * 4️⃣ URGENT REQUEST ALERT (Broadcaster - using Account 1 as default)
 */
const sendRequestAlert = (toEmail, request) => {
  return sendEmailJS(SERVICE_ID_1, WELCOME_TEMPLATE_ID, PUBLIC_KEY_1, PRIVATE_KEY_1, {
    to_name: "Valued Donor",
    to_email: toEmail,
    name: "BloodLink Emergency",
    email: "emergency@bloodlink.com",
    message: `🚨 URGENT: ${request.blood_type} Needed at ${request.hospital_name || 'Nearby Hospital'}`
  });
};

module.exports = {
  sendWelcomeEmail,
  sendRequestAlert,
  sendAppointmentConfirmation,
  sendRequestApprovalAlert
};
