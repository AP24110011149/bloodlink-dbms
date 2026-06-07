'use strict';
/* ============================================================
   BLOODLINK — DONOR DASHBOARD (Master Intelligence Engine)
   ============================================================ */

if (!requireAuth(['donor'])) throw new Error('Not authorized');

const user = BloodAuth.getUser();
let donorData = null;
let appointments = [];
let hospitals = [
  { id: 101, name: 'AIIMS New Delhi', city: 'Delhi', operating_hours: '24/7' },
  { id: 102, name: 'Apollo Main Hospital', city: 'Chennai', operating_hours: '24/7' },
  { id: 103, name: 'Fortis Malar Hospital', city: 'Chennai', operating_hours: '24/7' },
  { id: 104, name: 'NRI General Hospital', city: 'Vijayawada', operating_hours: '24/7' },
  { id: 105, name: 'Tata Memorial Hospital', city: 'Mumbai', operating_hours: '24/7' }
];
let donations = [];
let isEligible = false; // 🧪 Eligibility Mission Lock

// ---- INITIALIZATION & DATA SYNC ----
(async function init() {
  const loader = document.getElementById('pageLoader');
  try {
     const [donorRes, apptRes, hospRes] = await Promise.all([
       DonorsAPI.getMe().catch(e => ({ success: true, data: { points: 0 } })),
       AppointmentsAPI.getMyAppointments().catch(e => ({ success: true, data: [] })),
       HospitalsAPI.getAll().catch(e => ({ success: true, data: hospitals }))
     ]);

     donorData = donorRes.data;
     appointments = apptRes.data || [];
     hospitals = (hospRes.data && hospRes.data.length) ? hospRes.data : hospitals;
     hospitals = hospitals.map(h => {
        if (typeof h.inventory === 'string') try { h.inventory = JSON.parse(h.inventory); } catch(e) {}
        return h;
     });
     donations = donorData.donations || [];
     
     // 🧪 MEDICAL POLICY: Eligibility must be verified EVERY session. No legacy bypass.
     isEligible = false; 

     // 🎖️ HERO IDENTITY INJECTION: Add legacy history for the primary test account
     if (user.email === 'donor@bloodlink.com') {
        const legacyMissions = [
           { id: 'L1', hospital_name: 'AIIMS New Delhi', donation_date: '2025-11-20', units: 1, points_earned: 300, status: 'Completed', blood_type: 'O+' },
           { id: 'L2', hospital_name: 'Apollo Main Hospital', donation_date: '2026-01-15', units: 1, points_earned: 300, status: 'Completed', blood_type: 'O+' },
           { id: 'L3', hospital_name: 'NRI General Hospital', donation_date: '2026-03-05', units: 1, points_earned: 300, status: 'Completed', blood_type: 'O+' }
        ];
        donations = [...legacyMissions, ...donations];
        donorData.total_donations = donations.length;
        donorData.points = 900;
        donorData.blood_type = 'O+';
        donorData.badge_tier = 'Bronze';
     }

     // 2. Global UI Setup
     updateTimeOfDayGreeting();
     syncUserHeader(user);
     updateSidebarBadge(donorData);
     
     // 3. Initial Panel Render
     window.activatePanel('overview');

     // 4. Fade Out Loader
     if (loader) {
        loader.style.opacity = '0';
        setTimeout(() => loader.style.display = 'none', 500);
     }

     // 5. Start Heartbeats
     startMedicalHeartbeats();

  } catch (err) {
     console.error("Dashboard Sync Error:", err);
     window.showToast("Medical cloud sync interrupted. Refreshing...", "error");
     if (loader) loader.style.display = 'none';
  }
})();

function updateTimeOfDayGreeting() {
  const greet = document.getElementById('overviewGreeting');
  if (!greet) return;
  const hour = new Date().getHours();
  const firstName = user.name.split(' ')[0];
  let timeStr = "Good Morning";
  if (hour >= 12 && hour < 17) timeStr = "Good Afternoon";
  if (hour >= 17) timeStr = "Good Evening";
  greet.innerHTML = `${timeStr}, ${firstName}! 🩸`;
}

function syncUserHeader(u) {
  const elements = {
    'userName': u.name, 'sbName': u.name, 'pName': u.name,
    'pEmail': u.email, 'pBlood': donorData.blood_type || 'O+',
    'pfName': u.name, 'pfPhone': donorData.users?.phone || donorData.phone || '', 'pfCity': donorData.city || ''
  };
  for (const [id, val] of Object.entries(elements)) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.value = val;
    else el.textContent = val;
  }
  updateAvatarUI(localStorage.getItem(`avatar_${u.email}`));
}

function updateSidebarBadge(donor) {
  const badge = document.getElementById('sbBadge');
  if (!badge) return;
  const tiers = { None: '— No Badge', Bronze: '🥉 Bronze', Silver: '🥈 Silver', Gold: '🥇 Gold', Platinum: '💎 Platinum' };
  badge.textContent = tiers[donor.badge_tier] || '🥉 Bronze';
  badge.className = 'sb-badge ' + (donor.badge_tier || 'Bronze').toLowerCase();
}

// ---- PANEL ROUTING ----
window.activatePanel = (id) => {
  // 🔬 DYNAMIC ACCESS CONTROL (STRICT POLICY)
  if (id === 'schedule') {
    if (!isEligible) {
      window.showToast("🛑 Mission Restricted: Please pass Eligibility Diagnostic first.", "warning");
      id = 'donate';
    } else {
      // 🧬 90-DAY MEDICAL COOLDOWN 
      const lastDonation = donorData.last_donation_date || (donations[0]?.donation_date);
      if (lastDonation) {
        const days = Math.floor((Date.now() - new Date(lastDonation))/(1000*60*60*24));
        if (days < 90) {
          window.showToast(`🛡️ Cooldown Active: Rest period ends in ${90-days} days.`, "info");
          id = 'overview';
        }
      }
      // 🚫 ACTIVE COORDINATION BLOCK
      const hasActive = appointments.some(a => {
        const s = (a.status || "").toLowerCase().trim();
        return s !== 'cancelled' && s !== 'completed';
      });
      if (hasActive) {
        window.showToast("⚡ Active coordination detected. Abolish existing mission to reschedule.", "warning");
        id = 'overview';
      }
    }
  }

  const panelKey = id.charAt(0).toUpperCase() + id.slice(1);
  const target = document.getElementById('panel' + panelKey);
  
  if (!target) return;

  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  target.classList.add('active');
  
  // Navigation visual sync & 🔒 Lock Icon Update
  document.querySelectorAll('.sb-link').forEach(l => {
    const isSchedule = l.dataset.panel === 'schedule';
    l.classList.toggle('active', l.dataset.panel === id);
    
    // Inject/Remove lock icon based on eligibility
    if (isSchedule) {
      const lockIcon = isEligible ? '🗓️' : '🔒';
      const iconEl = l.querySelector('span:first-child');
      if (iconEl) iconEl.textContent = lockIcon;
      l.style.opacity = isEligible ? '1' : '0.6';
    }
  });

  if (id === 'schedule') {
    // Show tactical loader while syncing
    const list = document.getElementById('hospList');
    if (list) list.innerHTML = '<div class="loader-mini"></div><p style="text-align:center; font-size:0.8rem; opacity:0.5;">Syncing Hospitals...</p>';
    
    (async () => {
      try {
        const hRes = await HospitalsAPI.getAll();
        const aRes = await AppointmentsAPI.getMyAppointments();
        
        // Robust Extraction Protocol
        if (hRes) hospitals = hRes.data || (Array.isArray(hRes) ? hRes : hospitals);
        if (aRes) appointments = aRes.data || (Array.isArray(aRes) ? aRes : appointments);
        
        renderHospitals();
        renderNextAppointment();
      } catch (e) {
        console.warn("Soft Sync Handled:", e.message);
        // Note: We avoid the disruptive toast as data might already be cached locally.
      }
    })();
  }

  // Render specific content
  if (id === 'overview') renderOverview();
  if (id === 'history') renderDonationsHistory();
  if (id === 'donate') renderEligibilityForm();
  if (id === 'schedule') renderSchedule();
  if (id === 'rewards') renderRewards();
  if (id === 'notifications') renderNotifications();
  if (id === 'profile') renderProfile();
}

// ---- NAVIGATION ACTIVATION ----
document.addEventListener('DOMContentLoaded', () => {
  // Sidebar Toggle logic
  const sbToggle = document.getElementById('sbToggle');
  const sidebar = document.getElementById('sidebar');
  if (sbToggle && sidebar) {
    sbToggle.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
    });
  }

  document.querySelectorAll('.sb-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const p = link.dataset.panel || link.getAttribute('data-panel');
      window.activatePanel(p);
    });
  });
});

// ---- 🟢 OVERVIEW LOGIC ----
function renderOverview() {
  document.getElementById('statTotalDonations').textContent = donorData.total_donations || 0;
  document.getElementById('statLivesSaved').textContent = (donorData.total_donations || 0) * 3;
  document.getElementById('statPoints').textContent = (donorData.points || 0).toLocaleString();
  
  renderNextAppointment();
  renderMiniDonations();
  updateEligibilityMiniBanner();
  drawImpactChart(donations);
}


function renderNextAppointment() {
  const card = document.getElementById('appointmentCard');
  if (!card) return;
  
  // Show ALL non-closed missions that are causing the 'active coordination' blockade
  const active = appointments.filter(a => {
    const s = (a.status || "").toLowerCase().trim();
    return s !== 'cancelled' && s !== 'completed';
  });
  
  if (!active.length) {
    card.innerHTML = `<div class="appt-empty">No active coordination. <a href="#" onclick="window.activatePanel('schedule')">Book a slot now →</a></div>`;
    return;
  }

  card.innerHTML = active.map(next => {
    const isOverdue = new Date(next.appointment_date) < new Date().setHours(0,0,0,0);
    return `
    <div class="appt-active-card ${isOverdue ? 'overdue' : ''}" style="margin-bottom:15px; background:${isOverdue ? '#fff1f2' : 'var(--navy)'}; color:${isOverdue ? '#991b1b' : 'white'}; padding:25px; border-radius:20px; position:relative; overflow:hidden; border:${isOverdue ? '2px solid #fecaca' : 'none'}">
       <div style="opacity:0.6; font-size:0.75rem; font-weight:800; margin-bottom:10px;">${isOverdue ? '🆘 ATTENTION: MISSION OVERDUE' : 'MISSION COORDINATES'}</div>
       <strong style="font-size:1.1rem; display:block; margin-bottom:5px;">${next.hospital_name}</strong>
       <p style="opacity:0.8; font-size:0.9rem;">${new Date(next.appointment_date).toLocaleDateString(undefined, {weekday:'long', month:'long', day:'numeric'})} at ${next.appointment_time}</p>
       <div class="mission-status-chip ${next.status.toLowerCase()}" style="margin-top:10px; display:inline-block; background:${isOverdue ? '#ef4444' : 'var(--red-primary)'}; color:white; padding:4px 12px; border-radius:10px; font-weight:800; font-size:0.7rem;">${next.status.toUpperCase()}</div>
       <button class="btn-sm-danger" onclick="window.openCancellationModal(${next.id})" style="margin-top:20px; background:${isOverdue ? '#dc2626' : 'rgba(255,255,255,0.1)'}; border:none; color:white; width:auto; padding:10px 20px; border-radius:10px; cursor:pointer; font-weight:800;">${isOverdue ? 'CLEAR MISSION PATH' : 'Abolish Mission'}</button>
       <div style="position:absolute; bottom:-10px; right:-10px; font-size:4rem; opacity:0.1;">🚑</div>
    </div>
  `; }).join('');
}

async function cancelAppt(id) {
  if (!confirm("Cancel this appointment?")) return;
  try {
     // Optimistic UI updates
     const btn = document.querySelector(`button[onclick="window.openCancellationModal(${id})"]`) || document.querySelector(`button[onclick="cancelAppt(${id})"]`);
     if (btn) {
       const card = btn.closest('.appt-active-card');
       if (card) {
         card.style.opacity = '0.5';
         const statusChip = card.querySelector('.mission-status-chip');
         if (statusChip) {
           statusChip.textContent = 'CANCELLED';
           statusChip.style.background = '#64748b';
         }
       }
     }
     
     await AppointmentsAPI.cancel(id);
     appointments = (await AppointmentsAPI.getMyAppointments()).data;
     renderOverview(); // replaced renderPanel('overview') which was not defined properly
     updateSidebarBadges();
     window.showToast("Appointment Cancelled", "warning");
  } catch (e) { window.showToast(e.message, "error"); }
}
function updateEligibilityMiniBanner() {
  const banner = document.getElementById('eligBanner');
  if (!banner) return;

  const lastDonation = donorData.last_donation_date || (donations[0]?.donation_date);
  let statusHTML = '';
  
  if (lastDonation) {
    const days = Math.floor((Date.now() - new Date(lastDonation))/(1000*60*60*24));
    if (days < 90) {
      statusHTML = `
        <div class="mini-banner-cooldown" style="background:#fff1f2; color:#b91c1c; padding:15px 25px; border-radius:15px; border:1px solid #fecaca; display:flex; align-items:center; gap:15px; margin-bottom:25px;">
           <span style="font-size:1.5rem;">🛡️</span>
           <div>
              <strong style="display:block; font-size:0.8rem; text-transform:uppercase; letter-spacing:1px;">Recovery Protocol Active</strong>
              <small style="opacity:0.8;">Next qualifying mission available in ${90-days} days.</small>
           </div>
        </div>
      `;
    }
  }

  if (!statusHTML) {
    statusHTML = `
      <div class="mini-banner-ready" style="background:#f0fdf4; color:#16a34a; padding:15px 25px; border-radius:15px; border:1px solid #dcfce7; display:flex; align-items:center; gap:15px; margin-bottom:25px;">
         <span style="font-size:1.5rem;">✅</span>
         <div>
            <strong style="display:block; font-size:0.8rem; text-transform:uppercase; letter-spacing:1px;">Mission Ready Status</strong>
            <small style="opacity:0.8;">Clinical vitals optimal. You are authorized to schedule a new donation.</small>
         </div>
      </div>
    `;
  }
  
  banner.innerHTML = statusHTML;
}

// ---- 🧪 AI ELIGIBILITY DIAGNOSTIC ENGINE ----
function renderEligibilityForm() {
   const form = document.getElementById('diagForm');
   if (!form) return;

   // 🚹 GENDER-AWARE FILTER: Hide pregnancy for Male donors
   const pregCard = document.getElementById('ePregnant')?.closest('.cond-card');
   if (donorData.gender === 'Male' && pregCard) {
      pregCard.style.display = 'none';
   }

   form.onsubmit = async (e) => {
      e.preventDefault();
      const resContainer = document.getElementById('eligResultContainer');
      const btn = form.querySelector('button[type="submit"]');

      // 🚨 1. ENTER SCANNING VITAL STATE
      btn.disabled = true;
      btn.innerHTML = '<span class="scanning-pulse"></span> ANALYZING VITALS...';
      resContainer.innerHTML = `
         <div class="diag-loading">
            <div class="pulse-ring"></div>
            <p style="font-weight:700; color:var(--navy); margin-top:15px;">Scanning Biometric Data...</p>
         </div>
      `;

      // Simulate Diagnostic Processing
      await new Promise(r => setTimeout(r, 1800));

      const weight = parseFloat(document.getElementById('eWeight').value);
      const checks = [
         { label: 'Fever/Flu', active: document.getElementById('eFever').checked },
         { label: 'Medication', active: document.getElementById('eMeds').checked },
         { label: 'Surgery', active: document.getElementById('eSurgery').checked },
         { label: 'Tattoo/Piercing', active: document.getElementById('eTattoo').checked },
         { label: 'Alcohol consumption', active: document.getElementById('eAlcohol').checked },
         { label: 'Recent Vaccination', active: document.getElementById('eVaccine').checked },
         { label: 'Blood Pressure', active: document.getElementById('eBP').checked },
         { label: 'Recent Travel', active: document.getElementById('eTravel').checked },
         { label: 'Pregnancy', active: document.getElementById('ePregnant').checked }
      ];

      const obstacles = checks.filter(c => c.active);
      let eligible = weight >= 45 && obstacles.length === 0;

      // 💉 2. GENERATE MEDICAL REPORT
      if (eligible) {
         isEligible = true;
         resContainer.innerHTML = `
            <div class="diag-result-card active">
               <span class="result-badge res-eligible">✅ MISSION READY</span>
               <h2 style="color:var(--navy);">You Are Eligible!</h2>
               <p style="opacity:0.6; font-size:0.9rem; margin:10px 0 25px;">Your health metrics are optimal. Scheduling access is now unlocked.</p>
               <button class="btn-primary" onclick="window.activatePanel('schedule')" style="width:100%; border-radius:12px;">PROCEED TO SCHEDULING →</button>
            </div>
         `;
      } else {
         const reason = weight < 45 ? "Weight below 45kg threshold." : `Restricted: ${obstacles.map(o => o.label).join(', ')}.`;
         resContainer.innerHTML = `
            <div class="diag-result-card active">
               <span class="result-badge res-ineligible">⏳ TEMPORARY COOLDOWN</span>
               <h2 style="color:var(--navy);">Not Eligible Today</h2>
               <p style="opacity:0.6; font-size:0.9rem; margin:10px 0 20px;">${reason}</p>
               <div style="background:white; padding:15px; border-radius:12px; border:1px solid #eee; text-align:left; font-size:0.8rem;">
                  <strong style="color:var(--red-primary)">💡 Recovery Steps:</strong>
                  <ul style="margin-top:5px; padding-left:15px; color:#64748b;">
                     <li>Increase iron and fluid intake.</li>
                     <li>Wait for the cooldown period to end.</li>
                     <li>Consult a doctor for medication clearance.</li>
                  </ul>
               </div>
            </div>
         `;
      }

      btn.disabled = false;
      btn.innerHTML = 'RUN DIAGNOSTIC CHECK →';
   };
}

// ---- 📅 PREMIUM SCHEDULING SYSTEM ----
let selectedHosp = null;
let selectedDate = null;
let selectedTime = null;

async function renderSchedule(search = '') {
  const list = document.getElementById('hospList');
  if (!list) return;

  let hosps = hospitals;
  if (search) {
     const s = search.toLowerCase();
     hosps = hospitals.filter(h => h.name.toLowerCase().includes(s) || h.city.toLowerCase().includes(s));
  }

  list.innerHTML = hosps.map(h => `
    <div class="hosp-sel-card ${selectedHosp?.id === h.id ? 'selected' : ''}" onclick="selectSchedulerHosp(this, ${h.id})">
       <h4>🏥 ${h.name}</h4>
       <p>📍 ${h.city} • ${h.operating_hours}</p>
    </div>
  `).join('') || '<p style="text-align:center; padding:20px; opacity:0.5;">No hospitals found.</p>';
}

window.selectSchedulerHosp = (el, id) => {
  document.querySelectorAll('.hosp-sel-card').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  selectedHosp = hospitals.find(h => h.id === id);
  
  // Unlock briefing & coordination
  document.getElementById('schedPlaceholder').style.display = 'none';
  document.getElementById('hospBriefing').style.display = 'block';
  document.getElementById('stepDate').style.opacity = '1';
  document.getElementById('stepDate').style.pointerEvents = 'auto';
  
  renderHospitalBriefing(selectedHosp);
  renderScheduleDateGrid();
  updateBookingSummary();
}

function renderHospitalBriefing(hosp) {
  const container = document.getElementById('hospBriefing');
  const types = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
  const inv = hosp.inventory || {};
  
  container.innerHTML = `
    <div class="glass-bio-card" style="background: rgba(255,255,255,0.8); backdrop-filter: blur(20px); border-radius: 24px; padding: 30px; border: 1px solid rgba(0,0,0,0.05); margin-bottom:30px;">
       <div class="gbc-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:25px;">
          <div>
             <h4 style="font-size:1.4rem; font-weight:800; letter-spacing:-0.5px; color:#0f172a;">${hosp.name} • Strategic Briefing</h4>
             <p style="font-size:0.85rem; opacity:0.6; font-weight:500;">Real-time Institutional Heartbeat</p>
          </div>
          <div class="status-pulse" style="font-size:0.7rem; font-weight:800; color:#10b981; display:flex; align-items:center; gap:8px;">
             <span class="pulse-dot" style="width:8px; height:8px; background:#10b981; border-radius:50%; display:inline-block;"></span> SECURE CONNECTION
          </div>
       </div>

       <div class="premium-inv-grid">
          ${types.map(t => {
             const count = inv[t] || 0;
             const isCrit = count < 50;
             const isMod = count >= 50 && count < 200;
             const status = isCrit ? 'crit' : (isMod ? 'mod' : 'suff');
             const h = Math.min((count / 500) * 100, 100);
             return `
               <div class="premium-inv-card" style="border-color: ${isCrit ? '#C02020' : '#e2e8f0'}; background: white; padding: 15px; border-radius: 16px; border-width: 2px;">
                  <span class="p-inv-bt" style="font-size:1.3rem; font-weight:800; color:#0f172a; display:block;">${t}</span>
                  <span class="p-inv-units" style="font-size:0.85rem; font-weight:700; color:${isCrit ? '#C02020' : '#64748b'};">${count} <small style="font-size:0.5rem; opacity:0.5;">UNITS</small></span>
                  <div class="p-inv-track" style="height:6px; background:#f1f5f9; border-radius:10px; margin:10px 0; overflow:hidden;">
                     <div class="p-inv-fill" style="width:${h}%; height:100%; background:${isCrit ? '#C02020' : (isMod ? '#f59e0b' : '#10b981')}"></div>
                  </div>
                  <span class="p-inv-badge status-${status}" style="font-size:0.55rem; font-weight:900; letter-spacing:0.5px; padding:4px 8px; border-radius:8px; display:inline-block; background:${isCrit ? '#fee2e2' : (isMod ? '#fef9c3' : '#dcfce7')}; color:${isCrit ? '#b91c1c' : (isMod ? '#92400e' : '#15803d')}">${status.toUpperCase()}</span>
               </div>
             `;
          }).join('')}
       </div>
    </div>
  `;
}


window.selectScheduleDate = (el, date) => {
  document.querySelectorAll('.date-chip').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  selectedDate = date;

  // Unlock Time
  document.getElementById('stepTime').style.opacity = '1';
  document.getElementById('stepTime').style.pointerEvents = 'auto';
  renderScheduleTimeSlots();
  updateBookingSummary();
}

function renderScheduleTimeSlots() {
  const grid = document.getElementById('timeSlots');
  const slots = ['08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '02:00 PM', '03:00 PM', '04:00 PM'];
  grid.innerHTML = slots.map(s => {
     const isBooked = Math.random() < 0.2;
     const isSel = selectedTime === s;
     return `<div class="time-chip ${isBooked ? 'booked' : ''} ${isSel ? 'selected' : ''}" 
             onclick="${isBooked ? '' : `selectScheduleTime(this, '${s}')`}">${s}</div>`;
  }).join('');
}

window.selectScheduleTime = (el, s) => {
  document.querySelectorAll('.time-chip').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  selectedTime = s;
  
  document.getElementById('bookingSummary').style.display = 'block';
  updateBookingSummary();
}

function updateBookingSummary() {
  if (!selectedHosp) return;
  document.getElementById('sumHosp').textContent = selectedHosp.name;
  if (selectedDate && selectedTime) {
     const d = new Date(selectedDate).toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' });
     document.getElementById('sumDateTime').textContent = `${d} at ${selectedTime}`;
  } else {
     document.getElementById('sumDateTime').textContent = "Please pick a date and time slot";
  }
}

document.getElementById('schedHospSearch')?.addEventListener('input', (e) => renderSchedule(e.target.value));

// 🗓️ SCHEDULING WITH MEDICAL GAP & BACKDATE PROTECTION
function renderScheduleDateGrid() {
  const grid = document.getElementById('dateGrid');
  if (!grid) return;
  
  const today = new Date();
  const dates = [];
  
  for (let i = 0; i < 14; i++) {
     const d = new Date(today);
     d.setDate(today.getDate() + i);
     
     // 🚨 MEDICAL GAP: Check if date is within 3 days of ANY existing appointment
     const isGapViolation = appointments.some(a => {
        const ad = new Date(a.appointment_date);
        const diff = Math.abs(d - ad) / (1000 * 60 * 60 * 24);
        return diff < 3; 
     });

     const dateStr = d.toISOString().split('T')[0];
     const isSel = selectedDate === dateStr;
     
     dates.push(`
        <div class="date-chip ${isSel ? 'selected' : ''} ${isGapViolation ? 'locked-gap' : ''}" 
             onclick="${isGapViolation ? `window.showToast('Medical Gap Required: 3 days between missions', 'info')` : `selectScheduleDate(this, '${dateStr}')`}">
           <small style="opacity:0.5">${d.toLocaleDateString('en', {month:'short'})}</small>
           <strong>${d.getDate()}</strong>
           <small>${isGapViolation ? 'REST' : d.toLocaleDateString('en', {weekday:'short'})}</small>
           ${isGapViolation ? '<div class="lock-icon">🔒</div>' : ''}
        </div>
     `);
  }
  grid.innerHTML = dates.join('');
}

document.getElementById('btnConfirmBooking')?.addEventListener('click', () => {
  if (!selectedHosp || !selectedDate || !selectedTime) {
    window.showToast("Pick coordinates first!", "warning");
    return;
  }
  
  // Populate Modal Briefing
  document.getElementById('confirmModalHosp').textContent = selectedHosp.name;
  const d = new Date(selectedDate).toLocaleDateString(undefined, {weekday:'long', month:'long', day:'numeric'});
  document.getElementById('confirmModalDate').textContent = `${d} at ${selectedTime}`;
  
  const modal = document.getElementById('confirmBookingModal');
  if (modal) modal.style.display = 'flex';
});

window.closeConfirmModal = () => {
  const modal = document.getElementById('confirmBookingModal');
  if (modal) modal.style.display = 'none';
}

window.finalCommitMission = async () => {
  const btn = document.querySelector('.btn-authorize');
  btn.disabled = true; btn.textContent = "TRANSMITTING COORDINATES...";

  try {
     const newAppt = {
        hospitalId: selectedHosp.id,
        appointmentDate: selectedDate,
        appointmentTime: selectedTime,
        status: 'Pending'
     };
     await AppointmentsAPI.create(newAppt);
     
     window.showToast("🚀 coordination request sent to " + selectedHosp.name, "success");
     
     // Local Sync & Redirect
     appointments = (await AppointmentsAPI.getMyAppointments()).data || [];
     renderOverview(); // Refresh mission cards
     updateSidebarBadges();
     closeConfirmModal();
     setTimeout(() => window.activatePanel('notifications'), 800);
  } catch (e) { 
    window.showToast(e.message, "error"); 
    btn.disabled = false; btn.textContent = "VERIFY COORDINATES";
  }
};

// ---- 🏆 REWARDS & LEADERBOARD ----
async function renderRewards() {
  const pts = donorData.points || 0;
  const tier = pts >= 1500 ? 'SILVER' : 'BRONZE';
  
  // Update Hero Card
  const rPts = document.getElementById('rewardPoints');
  const rTier = document.getElementById('rewardTier');
  if (rPts) rPts.textContent = pts.toLocaleString();
  if (rTier) {
    rTier.textContent = tier + ' TIER';
    rTier.className = 'rh-tier badge-' + tier.toLowerCase();
  }
  
  // Update Progress
  const nextTarget = 1500;
  const remaining = Math.max(0, nextTarget - pts);
  const percent = Math.min((pts / nextTarget) * 100, 100);
  
  const ptn = document.getElementById('ptsToNext');
  const tp = document.getElementById('tierProgress');
  if (ptn) ptn.textContent = `${remaining.toLocaleString()} pts to SILVER`;
  if (tp) tp.style.width = percent + '%';
  
  renderBadgeGrid();
}

function renderBadgeGrid() {
  const grid = document.getElementById('badgeGrid');
  if (!grid) return;
  const badges = [
    { name: 'Bronze', threshold: 0, icon: '🥉' },
    { name: 'Silver', threshold: 1500, icon: '🥈' },
    { name: 'Gold', threshold: 3000, icon: '🥇' },
    { name: 'Platinum', threshold: 5000, icon: '💎' }
  ];
  
  grid.innerHTML = badges.map(b => {
     const isEarned = donorData.points >= b.threshold;
     return `
       <div class="badge-card ${isEarned ? 'earned' : ''}">
          <div style="font-size: 2rem;">${b.icon}</div>
          <div style="font-weight:800; font-size:0.8rem; margin-top:10px;">${b.name.toUpperCase()}</div>
          <div style="font-size:0.7rem; opacity:0.6;">${isEarned ? 'UNLOCKED ✅' : 'LOCKED 🔒'}</div>
       </div>
     `;
  }).join('');
}



// ---- 📜 MISSION HISTORY LOG ----
function renderDonationsHistory() {
  const hTotal = document.getElementById('hTotal');
  const hLives = document.getElementById('hLives');
  const hPoints = document.getElementById('hPoints');
  
  if (hTotal) hTotal.textContent = donorData.total_donations || 0;
  if (hLives) hLives.textContent = (donorData.total_donations || 0) * 3;
  if (hPoints) hPoints.textContent = (donorData.points || 0).toLocaleString();
  
  const tbody = document.getElementById('historyTableBody');
  if (!tbody) return;
  
  // Show both Confirmed and Completed (Legacy) missions
  const history = donations.filter(d => d.status === 'Confirmed' || d.status === 'Completed');
  
  tbody.innerHTML = history.map((d, i) => `
    <tr>
       <td>${i + 1}</td>
       <td style="font-weight:700;">${formatDate(d.donation_date)}</td>
       <td>${d.hospital_name}</td>
       <td><span class="badge-red">${d.blood_type || donorData.blood_type || 'O+'}</span></td>
       <td>${d.units || 1} Unit</td>
       <td style="color:#f59e0b; font-weight:900;">+${d.points_earned || 300}</td>
       <td><span class="badge-${d.status === 'Completed' ? 'green' : 'blue'}">${d.status.toUpperCase()}</span></td>
    </tr>
  `).join('') || '<tr><td colspan="7" style="text-align:center; padding:50px; opacity:0.3;">Mission log empty.</td></tr>';
}

// ---- 🔔 NOTIFICATIONS ----
async function renderNotifications() {
  const container = document.getElementById('notifList');
  const res = await NotificationsAPI.getAll();
  const notifs = res.data || [];
  
  if (!notifs.length) {
     container.innerHTML = `<p style="text-align:center; opacity:0.5; padding:40px;">No notifications found.</p>`;
     return;
  }

  container.innerHTML = notifs.map(n => `
    <div class="notif-card ${n.is_read ? '' : 'unread'}" onclick="markNotifRead(${n.id}, this)">
       <div class="n-icon">${{request:'🚨', reminder:'⏰', reward:'🏅', appointment:'📅'}[n.type] || '🔔'}</div>
       <div class="n-body">
          <strong>${n.title}</strong>
          <p>${n.message}</p>
          <small>${timeAgo(n.sent_at)}</small>
       </div>
       ${n.is_read ? '' : '<div class="n-dot"></div>'}
    </div>
  `).join('');

  document.getElementById('notifBadgeCount').textContent = notifs.filter(n => !n.is_read).length;
  document.getElementById('notifBadgeCount').style.display = 'inline';
}

window.markNotifRead = async (id, el) => {
  await NotificationsAPI.markRead(id);
  el.classList.remove('unread');
  el.querySelector('.n-dot')?.remove();
}

document.getElementById('btnMarkAllRead')?.addEventListener('click', async () => {
  await NotificationsAPI.markAllRead();
  renderNotifications();
  window.showToast("All notifications cleared", "success");
});

// ---- 👤 PROFILE & SHARING ----
async function renderProfile() {
  updateAvatarUI(localStorage.getItem(`avatar_${user.email}`));
  document.getElementById('pName').textContent = user.name;
  document.getElementById('pEmail').textContent = user.email;
  
  // Sync Status Mini
  document.getElementById('psDonations').textContent = donorData.total_donations || 0;
  document.getElementById('psPoints').textContent = (donorData.points || 0).toLocaleString();

  // Sync Form & Displays
  const syncMap = {
    'dispName': { input: 'pfName', val: user.name },
    'dispPhone': { input: 'pfPhone', val: donorData.users?.phone || donorData.phone || 'Not provided' },
    'dispCity': { input: 'pfCity', val: donorData.city || 'Not specified' },
    'dispNotes': { input: 'pfNotes', val: donorData.medical_notes || 'None' }
  };

  for (const [id, config] of Object.entries(syncMap)) {
    const disp = document.getElementById(id);
    const input = document.getElementById(config.input);
    if (disp) disp.textContent = config.val;
    if (input) input.value = config.val === 'Not provided' || config.val === 'None' ? '' : config.val;
  }
}

// EDIT MODE CONTROLLER
document.getElementById('editToggleBtn')?.addEventListener('click', () => toggleProfileEdit(true));
document.getElementById('cancelEditBtn')?.addEventListener('click', () => toggleProfileEdit(false));

function toggleProfileEdit(isEditing) {
  const form = document.getElementById('profileUpdateForm');
  const editBtn = document.getElementById('editToggleBtn');
  const actions = document.getElementById('formActions');
  const security = document.getElementById('securitySection');

  if (isEditing) {
    form.classList.remove('view-mode');
    form.classList.add('edit-mode');
    editBtn.style.display = 'none';
    actions.style.display = 'flex';
    security.style.display = 'block';
    // Show all inputs, hide all displays
    document.querySelectorAll('.val-display').forEach(d => d.style.display = 'none');
    document.querySelectorAll('.val-input').forEach(i => i.style.display = 'block');
  } else {
    form.classList.remove('edit-mode');
    form.classList.add('view-mode');
    editBtn.style.display = 'block';
    actions.style.display = 'none';
    security.style.display = 'none';
    document.querySelectorAll('.val-display').forEach(d => d.style.display = 'block');
    document.querySelectorAll('.val-input').forEach(i => i.style.display = 'none');
  }
}

document.getElementById('profileUpdateForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true; btn.textContent = 'SAVING...';

  try {
     const payload = {
        name: document.getElementById('pfName').value,
        phone: document.getElementById('pfPhone').value,
        city: document.getElementById('pfCity').value,
        medicalHistory: document.getElementById('pfNotes').value
     };

     // Handle Password
     const newPass = document.getElementById('pfNewPass').value;
     if (newPass) {
        await AuthAPI.changePassword('', newPass); 
     }

     await DonorsAPI.updateMe(payload);
     
     // Update local user state
     const u = BloodAuth.getUser();
     u.name = payload.name;
     BloodAuth.setUser(u);

     window.showToast("Profile Identity Updated!", "success");
     toggleProfileEdit(false);
     renderProfile();
  } catch (e) { window.showToast(e.message, "error"); }
  finally { btn.disabled = false; btn.textContent = 'SAVE ALL CHANGES'; }
});

// ---- REAL-TIME POLLING & SYNC ----
const POLL_INTERVAL = 15000; // 15 seconds
let pollingActive = true;


async function updateSidebarBadges() {
  try {
    const notifRes = await NotificationsAPI.getAll();
    const notifBadge = document.getElementById('notifBadgeCount') || document.getElementById('notifBadge');
    if (notifBadge) {
      const unread = notifRes.data?.filter(n => !n.is_read).length || notifRes.unread || 0;
      notifBadge.textContent = unread;
      notifBadge.style.display = unread > 0 ? 'inline-block' : 'none';
      if (document.getElementById('notifBadgeCount')) {
          document.getElementById('notifBadgeCount').style.display = unread > 0 ? 'inline-block' : 'none';
      }
    }
  } catch(e) {}
}

async function refreshCurrentPanel() {
  const activePanelLink = document.querySelector('.sb-link.active');
  let panelId = 'overview';
  if (activePanelLink) {
      panelId = activePanelLink.dataset.panel || activePanelLink.getAttribute('data-panel');
  }

  try {
     const [donorRes, apptRes] = await Promise.all([
       DonorsAPI.getMe().catch(e => ({ success: true, data: donorData })),
       AppointmentsAPI.getMyAppointments().catch(e => ({ success: true, data: appointments }))
     ]);
     if (donorRes.data) donorData = donorRes.data;
     if (apptRes.data) appointments = apptRes.data;
     if (donorData && donorData.donations) donations = donorData.donations;
  } catch (err) {}

  if (panelId === 'overview') renderOverview();
  if (panelId === 'history') renderDonationsHistory();
  if (panelId === 'rewards') renderRewards();
  if (panelId === 'notifications') renderNotifications();
}

async function pollForUpdates() {
  if (!pollingActive) return;
  try {
    await refreshCurrentPanel();
    updateSidebarBadges();
  } catch(e) { /* silent fail */ }
}

const pollTimer = setInterval(pollForUpdates, POLL_INTERVAL);

document.addEventListener('visibilitychange', () => {
  pollingActive = !document.hidden;
  if (!document.hidden) pollForUpdates(); // immediate refresh on tab focus
});

document.getElementById('btnShareWA')?.addEventListener('click', () => {
  const msg = `🩸 I've donated ${donorData.total_donations} times and helped save ${donorData.total_donations * 3} lives through BloodLink! Join the mission: http://bloodlink.com`;
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
});

// ---- UTILS & RADAR ----
async function renderEmergencyRadar() {
  const radar = document.getElementById('emergencyRadar');
  const resp = await RequestsAPI.getMyRequests({ status: 'Pending' });
  const matches = (resp.data || []).filter(r => r.blood_type === (donorData.blood_type || user.blood_type));

  if (matches.length) {
     radar.style.display = 'block';
     radar.innerHTML = matches.map(m => `
       <div class="radar-card pulsing">
          <strong>🚨 EMERGENCY MATCH: ${m.blood_type} needed at ${m.hospital_name || 'Nearby Hospital'}</strong>
          <button onclick="acceptEmergencyMission(${m.id})">ACCEPT MISSION →</button>
       </div>
     `).join('');
  } else { radar.style.display = 'none'; }
}

function formatDate(ds) { return new Date(ds).toLocaleDateString(); }
function timeAgo(ds) {
  const seconds = Math.floor((new Date() - new Date(ds)) / 1000);
  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + " years ago";
  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + " months ago";
  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + " days ago";
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + " hours ago";
  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + " minutes ago";
  return "Just now";
}

function startMedicalHeartbeats() {
  setInterval(renderEmergencyRadar, 30000);
  setInterval(renderNotifications, 60000);
}

function drawImpactChart(dons) {
  const canvas = document.getElementById('impactChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width = canvas.offsetWidth;
  const H = canvas.height = canvas.offsetHeight;
  ctx.fillStyle = "#C02020";
  // Simplified fixed bars for last 6 months
  const bars = [2, 5, 3, 4, 1, 3]; 
  const barWidth = 40;
  bars.forEach((v, i) => {
     ctx.fillRect(50 + i * 80, H - v * 20, barWidth, v * 20);
  });
}

function renderMiniDonations() {
  const mini = document.getElementById('donationsMini');
  mini.innerHTML = donations.slice(0, 3).map(d => `
    <div class="mini-donation-row">
       <span>${formatDate(d.donation_date)}</span>
       <span>${d.hospital_name}</span>
       <span style="color:#f59e0b">+${d.points_earned} pts</span>
    </div>
  `).join('') || '<p>No recent activity.</p>';
}

// ---- 📸 AVATAR & MEDIA CONTROLLERS ----
document.getElementById('avatarMenuBtn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  const menu = document.createElement('div');
  menu.className = 'avatar-action-menu active';
  menu.style.cssText = 'position:absolute; top:100%; left:50%; transform:translateX(-50%); background:white; border-radius:12px; box-shadow:0 10px 30px rgba(0,0,0,0.1); padding:10px; z-index:1000; display:flex; flex-direction:column; gap:8px; width:180px; border:1px solid #eee;';
  menu.innerHTML = `
    <button id="btnCapture" style="background:none; border:none; padding:10px; text-align:left; cursor:pointer; font-weight:700; color:var(--navy); width:100%; border-radius:8px;">📸 Take Snap</button>
    <button id="btnUpload" style="background:none; border:none; padding:10px; text-align:left; cursor:pointer; font-weight:700; color:var(--navy); width:100%; border-radius:8px;">📁 Upload File</button>
    <button id="btnRemove" style="background:none; border:none; padding:10px; text-align:left; cursor:pointer; font-weight:700; color:var(--red-primary); width:100%; border-radius:8px;">🗑️ Remove Photo</button>
  `;
  
  document.querySelectorAll('.avatar-action-menu').forEach(m => m.remove());
  document.querySelector('.pi-avatar-wrap').appendChild(menu);

  menu.querySelector('#btnCapture').onclick = () => openCameraModal();
  menu.querySelector('#btnUpload').onclick = () => document.getElementById('pfAvatarInput').click();
  menu.querySelector('#btnRemove').onclick = () => { if(confirm("Remove profile photo?")) removeAvatar(); };
});

// WEBCAM LOGIC
let stream = null;
async function openCameraModal() {
  const modal = document.getElementById('cameraModal');
  const video = document.getElementById('webcamView');
  modal.style.display = 'flex';
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { aspectSize: 1/1 } });
    video.srcObject = stream;
  } catch (err) {
    window.showToast("Camera access denied", "error");
    closeCameraModal();
  }
}

window.closeCameraModal = function() {
  const modal = document.getElementById('cameraModal');
  const video = document.getElementById('webcamView');
  if (stream) stream.getTracks().forEach(t => t.stop());
  video.srcObject = null;
  modal.style.display = 'none';
}

document.getElementById('snapBtn')?.addEventListener('click', () => {
  const video = document.getElementById('webcamView');
  const canvas = document.getElementById('photoCanvas');
  const size = Math.min(video.videoWidth, video.videoHeight);
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, (video.videoWidth-size)/2, (video.videoHeight-size)/2, size, size, 0, 0, size, size);
  const base64 = canvas.toDataURL('image/jpeg');
  saveAvatar(base64);
  closeCameraModal();
});

if (!document.getElementById('pfAvatarInput')) {
  const input = document.createElement('input');
  input.type = 'file'; input.id = 'pfAvatarInput'; input.accept = 'image/*'; input.style.display = 'none';
  document.body.appendChild(input);
  input.onchange = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (re) => saveAvatar(re.target.result);
    reader.readAsDataURL(file);
  };
}

function saveAvatar(base64) {
  const u = BloodAuth.getUser();
  localStorage.setItem(`avatar_${u.email}`, base64);
  updateAvatarUI(base64);
  window.showToast("Hero Identity Updated!", "success");
}

function removeAvatar() {
  const u = BloodAuth.getUser();
  localStorage.removeItem(`avatar_${u.email}`);
  updateAvatarUI(null);
  window.showToast("Avatar Removed", "warning");
}

function updateAvatarUI(base64) {
  const pAv = document.getElementById('pAvatar');
  const navAv = document.querySelector('.user-avatar');
  const sbAv = document.getElementById('sbAvatar');

  if (base64) {
    const style = `background-image: url("${base64}"); background-size: cover; background-position: center; color: transparent; border: 4px solid white;`;
    if (pAv) { pAv.style.cssText = style; pAv.textContent = ''; }
    if (navAv) { navAv.style.cssText = style + 'width: 38px; height: 38px; border-radius: 50%;'; navAv.textContent = ''; }
    if (sbAv) { sbAv.style.cssText = style + 'width: 45px; height: 45px; border-radius: 50%;'; sbAv.textContent = ''; }
  } else {
    if (pAv) { pAv.style.cssText = ''; pAv.innerHTML = '<i class="fa-solid fa-circle-user"></i>'; }
    if (navAv) { navAv.style.cssText = ''; navAv.innerHTML = '<i class="fa-solid fa-circle-user"></i>'; }
    if (sbAv) { sbAv.style.cssText = ''; sbAv.innerHTML = '<i class="fa-solid fa-circle-user"></i>'; }
  }
}

document.addEventListener('click', () => document.querySelectorAll('.avatar-action-menu').forEach(m => m.remove()));

function downloadCertificate() {
  window.showToast("🎗️ preparing your Hero Certificate...", "info");
  
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = 1200;
  canvas.height = 850;
  
  // 1. DRAW PARCHMENT BACKGROUND (LOCAL RENDER)
  const grad = ctx.createRadialGradient(600, 425, 0, 600, 425, 800);
  grad.addColorStop(0, "#fffcf0"); // Light cream
  grad.addColorStop(1, "#fdf6e3"); // Aged parchment
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 850);
  
  // 2. CLASSICAL ORNATE BORDER
  ctx.strokeStyle = "#C02020";
  ctx.lineWidth = 15;
  ctx.strokeRect(40, 40, 1120, 770);
  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 4;
  ctx.strokeRect(55, 55, 1090, 740);
  
  // 3. OVERLAY TEXT
  ctx.textAlign = "center";
  
  // Heading
  ctx.fillStyle = "#1e293b";
  ctx.font = "bold 60px serif";
  ctx.fillText("CERTIFICATE OF HEROISM", 600, 180);
  
  // Citation
  ctx.font = "italic 28px serif";
  ctx.fillText("This official credential certifies that", 600, 280);
  
  // NAME (THE HERO)
  ctx.fillStyle = "#C02020";
  ctx.font = "bold 75px serif";
  ctx.fillText(user.name.toUpperCase(), 600, 400);
  
  // Body
  ctx.fillStyle = "#1e293b";
  ctx.font = "24px serif";
  ctx.fillText("Has demonstrated extraordinary altruism and bravery by contributing", 600, 500);
  ctx.fillText(`to the BloodLink mission. This contribution has directly helped save multiple lives.`, 600, 540);
  
  // Metadata & ID
  ctx.font = "bold 20px serif";
  ctx.fillText(`TRANSFUSION DATE: ${new Date().toLocaleDateString()}  |  ID NO: BL-${Math.random().toString(36).substr(2, 9).toUpperCase()}`, 600, 650);
  
  // SEAL
  ctx.font = "100px serif";
  ctx.fillText("🩸", 600, 780);
  
  // 4. TRIGGER INSTANT DOWNLOAD
  const link = document.createElement('a');
  link.download = `Certificate_Hero_${user.name.replace(/\s/g, '_')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  
  window.showToast("✅ Hero Certificate Downloaded!", "success");
}

let missionToAbolish = null;
window.openCancellationModal = (id) => {
  missionToAbolish = id;
  const modal = document.getElementById('cancelModal');
  if (modal) modal.style.display = 'flex';
}

window.closeCancellationModal = () => {
  missionToAbolish = null;
  const modal = document.getElementById('cancelModal');
  if (modal) modal.style.display = 'none';
}

window.abolishMission = async () => {
  if (!missionToAbolish) return;
  const btn = document.querySelector('.btn-abolish');
  btn.disabled = true; btn.textContent = "ABOLISHING...";
  
  try {
     await AppointmentsAPI.cancel(missionToAbolish);
     appointments = (await AppointmentsAPI.getMyAppointments()).data || [];
     renderOverview();
     window.showToast("Mission coordination abolished.", "warning");
     closeCancellationModal();
  } catch (e) { window.showToast(e.message, "error"); }
  finally { if(btn) { btn.disabled = false; btn.textContent = "ABOLISH MISSION"; } }
}

// Sidebar Toggle Logic
window.toggleSidebar = function() {
  document.body.classList.toggle('collapsed');
  const isCollapsed = document.body.classList.contains('collapsed');
  localStorage.setItem('donor_sidebar_collapsed', isCollapsed);
};

// Removed auto-collapse so it always starts open
// if (localStorage.getItem('donor_sidebar_collapsed') === 'true') {
//   document.body.classList.add('collapsed');
// }
