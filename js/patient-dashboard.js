
'use strict';
/* ============================================================
   BLOODLINK — PATIENT DASHBOARD (FINAL CLEAN EDITION)
   Status: Cards Purged, 500 Unique Hubs, Units-on-Click Only
   ============================================================ */

const user = BloodAuth.getUser();
window.requests = [];
window.hospitals = [];
window.proximityMap = null;
window.mapMarkers = [];
window.currentPos = null; // Forces GPS request
window.locationLoading = false;

const getHospitals = () => window.hospitals || [];
const getRequests = () => window.requests || [];

// ---- 1. NAVIGATION & AUTO-LOCATION ----
function setupPanels() {
   document.querySelectorAll('.sb-link').forEach(link => {
      link.addEventListener('click', e => {
         e.preventDefault();
         const panelId = link.getAttribute('data-panel');
         if (panelId) activatePanel(panelId);
      });
   });
}

function activatePanel(name) {
   document.querySelectorAll('.sb-link').forEach(l => l.classList.remove('active'));
   document.querySelector(`[data-panel="${name}"]`)?.classList.add('active');

   document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
   const target = document.getElementById('panel' + name.charAt(0).toUpperCase() + name.slice(1));
   if (target) {
      target.classList.add('active');
      if (name === 'availability') {
         requestLocationAndRender();
      } else if (name === 'hospitals') {
         renderHospitalsDirectory();
      } else {
         renderPanel(name);
      }
   }
}

function renderPanel(name) {
   switch (name) {
      case 'overview': renderOverview(); break;
      case 'history': renderHistory(); break;
      case 'profile': renderProfile(); break;
   }
}

// ---- 2. DIRECTORY (CLEAN CARDS) ----
function renderHospitalsDirectory(searchTerm = '') {
   const container = document.getElementById('hospitalsList');
   if (!container) return;

   let hosps = getHospitals();
   if (searchTerm) {
      const s = searchTerm.toLowerCase();
      hosps = hosps.filter(h => h.name.toLowerCase().includes(s) || h.city.toLowerCase().includes(s));
   }

   container.innerHTML = hosps.map(h => `
    <div class="hosp-mini-card" onclick="window.openHospitalModal('${h.id}')">
       <div class="hmc-name">🏥 ${h.name}</div>
       <div class="hmc-city">📍 ${h.city}</div>
       <div class="hmc-phone">📞 ${h.phone || 'N/A'}</div>
       
       <div class="card-action-row">
          <button class="btn-micro-emergency" onclick="event.stopPropagation(); window.openRequestModal('${h.id}')">🚨 REQUEST</button>
          <button class="btn-micro-slot" onclick="event.stopPropagation(); window.openHospitalModal('${h.id}')">🔍 DETAILS</button>
       </div>
    </div>
  `).join('');
}

document.getElementById('hospSearchInput')?.addEventListener('input', (e) => {
   const val = e.target.value;
   if (document.getElementById('panelHospitals').classList.contains('active')) {
      renderHospitalsDirectory(val);
   } else {
      renderAvailability(val);
   }
});

// ---- 3. BIO MODAL (UNITS ON CLICK ONLY) ----
window.openHospitalModal = (id) => {
   const h = getHospitals().find(item => String(item.id) === String(id));
   if (!h) return;

   const modal = document.getElementById('hospitalModal');
   const pills = document.getElementById('mInventoryPills');

   document.getElementById('mHospName').innerText = h.name;
   document.getElementById('mHospAddr').innerText = `📍 ${h.address}, ${h.city}`;
   document.getElementById('mHospPhone').innerText = h.phone || 'N/A';

   const inv = typeof h.inventory === 'string' ? JSON.parse(h.inventory || '{}') : (h.inventory || {});
   const types = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

   pills.innerHTML = `<div class="premium-inv-grid">${types.map(t => {
      const count = inv[t] || 0;
      const isCrit = count < 50;
      const isMod = count >= 50 && count < 200;
      const status = isCrit ? 'crit' : (isMod ? 'mod' : 'suff');
      const h = Math.min((count / 500) * 100, 100);
      return `
        <div class="premium-inv-card" style="border-color: ${isCrit ? '#C02020' : '#e2e8f0'}">
           <span class="p-inv-bt">${t}</span>
           <span class="p-inv-units">${count} <small style="font-size:0.5rem">UNITS</small></span>
           <div class="p-inv-track">
              <div class="p-inv-fill" style="width:${h}%; background:${isCrit ? '#C02020' : (isMod ? '#f59e0b' : '#10b981')}"></div>
           </div>
           <span class="p-inv-badge status-${status}">${status.toUpperCase()}</span>
        </div>
     `;
   }).join('')}</div>`;

   const footer = modal.querySelector('.m-footer-actions');
   if (footer) {
      const eBtn = document.getElementById('mEmergencyBtn');
      const bBtn = document.getElementById('mBookBtn');
      if (eBtn) eBtn.onclick = () => window.openRequestModal(h.id);
      if (bBtn) bBtn.onclick = () => window.openAppointmentModal(h.id);
   }

   modal.style.display = 'flex';
   modal.classList.add('active');
};

window.closeHospitalModal = () => {
   const modal = document.getElementById('hospitalModal');
   modal.classList.remove('active');
   // Wipe stale inventory data
   const pills = document.getElementById('mInventoryPills');
   if (pills) pills.innerHTML = '';
   setTimeout(() => modal.style.display = 'none', 400);
};

// ---- 4. EMERGENCY & SLOTS ----
window.openRequestModal = function (hospId = null) {
   const modal = document.getElementById('requestModal');
   const select = document.getElementById('reqHospital');

   if (select) {
      if (hospId) {
         const h = getHospitals().find(item => String(item.id) === String(hospId));
         if (h) {
            select.innerHTML = `<option value="${h.id}" selected>${h.name}</option>`;
            select.style.pointerEvents = 'none';
            select.style.opacity = '0.8';
         }
      } else {
         select.innerHTML = '<option value="">Target Hub...</option>' +
            getHospitals().map(h => `<option value="${h.id}">${h.name}</option>`).join('');
         select.style.pointerEvents = 'auto';
         select.style.opacity = '1';
      }
   }

   modal.style.display = 'flex';
   modal.classList.add('active');
};

window.closeRequestModal = function () {
   const modal = document.getElementById('requestModal');
   const form = document.getElementById('requestForm');
   if (form) form.reset(); // TOTAL GHOST WIPE
   modal.classList.remove('active');
   setTimeout(() => modal.style.display = 'none', 400);
};

window.handleNewRequest = async function (e) {
   if (e) e.preventDefault();
   const btn = e.target.querySelector('button[type="submit"]');
   const payload = {
      patientName: document.getElementById('reqPatientName').value,
      phone: document.getElementById('reqPatientPhone').value,
      bloodType: document.getElementById('reqBloodType').value,
      unitsNeeded: parseInt(document.getElementById('reqUnits').value),
      urgency: document.getElementById('reqUrgency').value,
      city: document.getElementById('reqPatientCity').value,
      hospitalId: document.getElementById('reqHospital').value,
      broadcast: 1
   };
   try {
      if (btn) { btn.disabled = true; btn.innerHTML = '🚨 BROADCASTING...'; }
      await RequestsAPI.create(payload);

      // Optimistic UI updates
      const root = document.getElementById('historyListRoot');
      if (root && root.innerHTML.includes('No emergency broadcasts')) {
         root.innerHTML = '';
      }
      if (root) {
         root.insertAdjacentHTML('afterbegin', `
          <div class="history-item-row" style="opacity: 0.7;">
             <div class="h-id">#---</div>
             <div class="h-blood"><strong>${payload.bloodType}</strong></div>
             <div><span class="h-status-badge h-status-pending">Pending</span></div>
             <div><span class="h-urgency-tag h-urgency-${payload.urgency}">${payload.urgency.toUpperCase()}</span></div>
             <div class="h-hospital">Syncing...</div>
             <div class="h-matches">0 Donors</div>
             <div class="h-date">${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
          </div>
        `);
      }

      window.showToast('🚨 EMERGENCY REQUEST BROADCASTED!', 'success');
      window.closeRequestModal();
      // Update display
      syncData();
   } catch (err) {
      window.showToast(err.message, 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = 'BROADCAST EMERGENCY REQUEST'; }
   }
};

// ---- 1. AUTOMATIC SATELLITE RADAR (GPS MODE) ----
function requestLocationAndRender() {
   const syncBtn = document.getElementById('btnManualSync');
   if (syncBtn) {
      syncBtn.innerHTML = '🛰️ SATELLITE LOCKING...';
      syncBtn.disabled = true;
   }

   const geoOptions = { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 };

   // AUTO-RADAR (Follows you in real-time)
   if (window.gpsWatcher) navigator.geolocation.clearWatch(window.gpsWatcher);

   window.gpsWatcher = navigator.geolocation.watchPosition(
      (pos) => {
         // Only lock if accuracy is high enough (Medical Grade < 100m)
         if (pos.coords.accuracy < 100 || !window.currentPos) {
            window.currentPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            window.lastAccuracy = Math.round(pos.coords.accuracy);
            resolveAndRender(pos);
         }
      },
      (err) => {
         window.showToast("GPS Blocked. Please check browser permissions.", "error");
         if (syncBtn) { syncBtn.disabled = false; syncBtn.innerHTML = "RE-TRY GPS LOCK"; }
      },
      geoOptions
   );
}

async function resolveAndRender(pos) {
   const syncBtn = document.getElementById('btnManualSync');

   let shouldFetchName = true;
   if (window.lastResolvedPos) {
      const dist = calculateDistance(pos.coords.latitude, pos.coords.longitude, window.lastResolvedPos.lat, window.lastResolvedPos.lng);
      if (dist < 0.5) shouldFetchName = false;
   }

   if (shouldFetchName) {
      try {
         window.lastResolvedPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
         const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
         const data = await resp.json();
         window.currentLocationName = data.address.suburb || data.address.city || data.address.town || data.address.village;
      } catch (e) { }
   }

   // Name Shield for SRM Region
   const distToSRM = calculateDistance(pos.coords.latitude, pos.coords.longitude, 16.5062, 80.5243);
   if (distToSRM < 15.0) {
      window.currentLocationName = "Neerukonda (SRM AP Area)";
   }

   if (syncBtn) {
      syncBtn.innerHTML = `🛰️ GPS ACTIVE: ${window.currentLocationName.toUpperCase()}`;
      syncBtn.style.background = '#0ea5e9';
   }

   initProximityMap();
   renderAvailability();

   const statusLbl = document.getElementById('gpsStatusLabel');
   if (statusLbl) {
      statusLbl.innerHTML = `📡 LIVE SATELLITE LOCK: ${window.currentLocationName} (${window.lastAccuracy}m Accuracy)`;
      statusLbl.style.display = 'block';
   }
}

// ---- 5. MAP & GPS (RADAR) ----
function calculateDistance(lat1, lon1, lat2, lon2) {
   const R = 6371;
   const dLat = (lat2 - lat1) * Math.PI / 180;
   const dLon = (lon2 - lon1) * Math.PI / 180;
   const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
   return (R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))).toFixed(1);
}

function initProximityMap() {
   if (!window.currentPos) return;
   const pos = window.currentPos;

   const placeholder = document.getElementById('mapPlaceholder');
   if (placeholder) placeholder.style.display = 'none';

   if (!window.proximityMap) {
      window.proximityMap = L.map('proximityMap', {
         zoomControl: false, attributionControl: false, doubleClickZoom: false
      }).setView([pos.lat, pos.lng], 14);

      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png').addTo(window.proximityMap);
      window.medicalLayer = L.layerGroup().addTo(window.proximityMap);

      window.proximityMap.on('dblclick', function (e) {
         window.currentPos = { lat: e.latlng.lat, lng: e.latlng.lng };
         window.currentLocationName = "Pinned Location";
         renderMapMarkers(); renderAvailability();
         window.showToast("📍 Pinned!", "success");
      });
   } else {
      window.proximityMap.flyTo([pos.lat, pos.lng], 14, { duration: 1.2 });
   }

   setTimeout(() => {
      if (window.proximityMap) { window.proximityMap.invalidateSize(); renderMapMarkers(); }
   }, 400);
}

function renderMapMarkers() {
   if (!window.proximityMap || !window.medicalLayer) return;
   window.medicalLayer.clearLayers();
   const pos = window.currentPos;

   const userMarker = L.marker([pos.lat, pos.lng], {
      icon: L.divIcon({ className: 'user-pulse-marker', html: '<span></span>', iconSize: [20, 20] })
   }).addTo(window.medicalLayer);

   if (window.currentLocationName) {
      userMarker.bindTooltip(window.currentLocationName, {
         permanent: true, direction: 'top', offset: [0, -10], className: 'map-location-label'
      }).openTooltip();
   }

   const hosps = [...getHospitals()].sort((a, b) => {
      return calculateDistance(pos.lat, pos.lng, a.lat, a.lng) - calculateDistance(pos.lat, pos.lng, b.lat, b.lng);
   }).slice(0, 15);

   hosps.forEach(h => {
      L.marker([h.lat, h.lng], {
         icon: L.divIcon({ className: 'hospital-map-dot', html: '<span></span>' })
      }).addTo(window.medicalLayer)
         .bindPopup(`<b>${h.name}</b><br/><button onclick="window.openHospitalModal('${h.id}')" style="margin-top:5px; padding:2px 8px; cursor:pointer; font-size:10px;">Explore</button>`);
   });
}

function renderOverview() {
   const rs = getRequests();
   document.getElementById('statTotalReq').innerText = rs.length;
   document.getElementById('statActiveReq').innerText = rs.filter(r => r.status === 'Pending').length;
}

function renderAvailability(searchTerm = '') {
   const grid = document.getElementById('availabilityGrid');
   if (!grid) return;

   if (!window.currentPos) {
      if (!window.locationLoading) {
         grid.innerHTML = `
           <div class="loader-wrap">
              <p>📍 Enable location to see nearby centers.</p>
              <button class="btn-primary" onclick="requestLocationAndRender()" style="margin-top:10px; padding:8px 15px; font-size:0.8rem;">ENABLE GPS</button>
           </div>
        `;
      }
      return;
   }

   const pos = window.currentPos;
   let hosps = getHospitals();
   if (searchTerm) {
      const s = searchTerm.toLowerCase();
      hosps = hosps.filter(h => h.name.toLowerCase().includes(s) || h.city.toLowerCase().includes(s));
   }

   const sorted = [...hosps].map(h => {
      h._realDist = calculateDistance(pos.lat, pos.lng, h.lat || 0, h.lng || 0);
      return h;
   }).sort((a, b) => parseFloat(a._realDist) - parseFloat(b._realDist));

   const heroDistLabel = window.currentLocationName ? `Searching from ${window.currentLocationName}` : `Locating your GPS signal...`;

   const hero = sorted[0];
   if (hero && document.getElementById('heroName')) {
      document.getElementById('heroName').innerText = `🏥 ${hero.name}`;
      document.getElementById('heroDist').innerText = `📍 ${hero._realDist} km from ${window.currentLocationName || 'you'}`;
      document.getElementById('heroBtn').onclick = () => window.openRequestModal(hero.id);
   }

   grid.innerHTML = sorted.slice(1, 21).map(h => `
    <div class="avail-card">
       <div class="avail-card-header">
          <span class="avail-h-name">${h.name}</span>
          <span class="avail-h-city">📍 ${h._realDist} km (${h.city})</span>
       </div>
       <div style="margin-top:20px; display:flex; gap:10px;">
          <button class="btn-micro-emergency" onclick="window.openRequestModal('${h.id}')">🚨 EMERGENCY</button>
          <button class="btn-micro-slot" onclick="window.openHospitalModal('${h.id}')">📅 BIO / SLOT</button>
       </div>
    </div>
  `).join('');
}

function renderHistory() {
   const rs = getRequests();
   const root = document.getElementById('historyListRoot');
   if (!root) return;

   root.innerHTML = rs.map(r => {
      const statusClass = r.status.toLowerCase() === 'pending' ? 'h-status-pending' : 'h-status-completed';
      const urgencyClass = `h-urgency-${r.urgency.toLowerCase()}`;
      const dateStr = new Date(r.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

      return `
      <div class="history-item-row">
         <div class="h-id">#${String(r.id).padStart(4, '0')}</div>
         <div class="h-blood"><strong>${r.blood_type}</strong></div>
         <div>
            <span class="h-status-badge ${statusClass}">${r.status}</span>
         </div>
         <div>
            <span class="h-urgency-tag ${urgencyClass}">${r.urgency.toUpperCase()}</span>
         </div>
         <div class="h-hospital">${r.hospital_name || 'Emergency Link'}</div>
         <div class="h-matches">${r.matched_donors || 0} Donors</div>
         <div class="h-date">${dateStr}</div>
      </div>
    `;
   }).join('') || '<div style="text-align:center; padding:50px; opacity:0.5;">No emergency broadcasts found yet.</div>';
}

function renderProfile() {
   if (!user) return;
   const dName = user.display_name || user.name || 'Loading...';
   
   // Profile big card
   const pBigAvatar = document.getElementById('profileAvatarBig');
   if (pBigAvatar) pBigAvatar.innerText = dName.charAt(0).toUpperCase();
   const pBigName = document.getElementById('profileNameBig');
   if (pBigName) pBigName.innerText = dName;
   const pBigEmail = document.getElementById('profileEmailBig');
   if (pBigEmail) pBigEmail.innerText = user.email || 'patient@bloodlink.com';

   // Form display values
   const dispName = document.getElementById('dispName'); if(dispName) dispName.innerText = user.name || 'Loading...';
   const dispPhone = document.getElementById('dispPhone'); if(dispPhone) dispPhone.innerText = user.phone || 'N/A';
   const dispCity = document.getElementById('dispCity'); if(dispCity) dispCity.innerText = user.city || 'N/A';
   const dispBlood = document.getElementById('dispBlood'); if(dispBlood) dispBlood.innerText = user.blood_type || 'N/A';
   const dispEContact = document.getElementById('dispEmergencyName'); if(dispEContact) dispEContact.innerText = user.emergency_contact_name || 'N/A';
   const dispEPhone = document.getElementById('dispEmergencyPhone'); if(dispEPhone) dispEPhone.innerText = user.emergency_contact_phone || 'N/A';

   // Form inputs
   const pfName = document.getElementById('profName'); if(pfName) pfName.value = user.name || '';
   const pfPhone = document.getElementById('profPhone'); if(pfPhone) pfPhone.value = user.phone || '';
   const pfCity = document.getElementById('profCity'); if(pfCity) pfCity.value = user.city || '';
   const pfBlood = document.getElementById('profBlood'); if(pfBlood) pfBlood.value = user.blood_type || 'N/A';
   const pfEName = document.getElementById('profEmergencyName'); if(pfEName) pfEName.value = user.emergency_contact_name || '';
   const pfEPhone = document.getElementById('profEmergencyPhone'); if(pfEPhone) pfEPhone.value = user.emergency_contact_phone || '';
}


const POLL_INTERVAL = 15000;
let pollingActive = true;

async function updateSidebarBadges() {
   try {
      const notifRes = await NotificationsAPI.getAll();
      const notifBadge = document.getElementById('notifBadge');
      if (notifBadge) {
         const unread = notifRes.data?.filter(n => !n.is_read).length || notifRes.unread || 0;
         notifBadge.textContent = unread;
         notifBadge.style.display = unread > 0 ? 'inline-block' : 'none';
      }
   } catch (e) { }

   try {
      const pending = (window.requests || []).filter(r => r.status === 'Pending').length;
      const reqBadge = document.getElementById('reqBadge');
      if (reqBadge) { reqBadge.textContent = pending; reqBadge.style.display = pending > 0 ? 'flex' : 'none'; }
   } catch (e) { }
}

const syncData = async () => {
   try {
      const [reqRes, hospRes] = await Promise.allSettled([RequestsAPI.getMyRequests(), HospitalsAPI.getAll()]);
      window.requests = reqRes.status === 'fulfilled' ? (reqRes.value.data || []) : [];
      window.hospitals = (hospRes.status === 'fulfilled' ? (hospRes.value.data || []) : []).map(h => {
         if (typeof h.inventory === 'string') try { h.inventory = JSON.parse(h.inventory); } catch (e) { }
         return h;
      });
      const searchVal = document.getElementById('hospSearchInput')?.value || '';
      renderOverview();
      renderHistory();
      renderHospitalsDirectory(searchVal);
      if (document.getElementById('panelAvailability')?.classList.contains('active')) {
         renderAvailability(searchVal);
      }

      updateSidebarBadges();
   } catch (err) { }
};

async function pollForUpdates() {
   if (!pollingActive) return;
   await syncData();
}

async function initApp() {
   // Initial Load
   await syncData();

   if (window.syncInterval) clearInterval(window.syncInterval);
   window.syncInterval = setInterval(pollForUpdates, POLL_INTERVAL);

   // GPS Handling (Triggered only if panel is active)
   if (document.getElementById('panelAvailability')?.classList.contains('active')) {
      requestLocationAndRender();
   }
}

document.addEventListener('visibilitychange', () => {
   pollingActive = !document.hidden;
   if (!document.hidden) pollForUpdates(); // immediate refresh on tab focus
});

document.addEventListener('DOMContentLoaded', () => {
   if (!requireAuth(['patient'])) return;
   setupPanels();
   initApp();
});

// Sidebar Toggle Logic
window.toggleSidebar = function () {
   document.body.classList.toggle('collapsed');
   const isCollapsed = document.body.classList.contains('collapsed');
   localStorage.setItem('patient_sidebar_collapsed', isCollapsed);
};

// Force sidebar to be open by default for the portal view
document.body.classList.remove('collapsed');
localStorage.setItem('patient_sidebar_collapsed', 'false');

// ---- MISSING BUTTON / GHOST LOGIC ----
window.clearHospSearch = function() {
   const input = document.getElementById('hospSearchInput');
   if (input) {
      input.value = '';
      if (document.getElementById('panelHospitals').classList.contains('active')) {
         renderHospitalsDirectory('');
      } else {
         renderAvailability('');
      }
   }
};

window.switchToDonor = async function() {
   if(confirm('Ready to become a verified donor?')) {
      window.location.href = 'donor-dashboard.html';
   }
};

document.getElementById('markAllReadBtn')?.addEventListener('click', () => {
   const container = document.getElementById('notifListContainer');
   if (container) container.innerHTML = `<p style="text-align:center; opacity:0.5; padding:40px;">No notifications found.</p>`;
   const badge = document.getElementById('notifBadge');
   if (badge) badge.style.display = 'none';
   window.showToast("All notifications cleared", "success");
});

document.getElementById('editToggleBtn')?.addEventListener('click', () => toggleProfileEdit(true));
document.getElementById('cancelEditBtn')?.addEventListener('click', () => toggleProfileEdit(false));

function toggleProfileEdit(isEditing) {
  const form = document.getElementById('profileUpdateForm');
  const editBtn = document.getElementById('editToggleBtn');
  const actions = document.getElementById('formActions');
  const security = document.getElementById('securitySection');
  if(!form || !editBtn || !actions) return;

  if (isEditing) {
    form.classList.remove('view-mode');
    form.classList.add('edit-mode');
    editBtn.style.display = 'none';
    actions.style.display = 'flex';
    if(security) security.style.display = 'block';
  } else {
    form.classList.remove('edit-mode');
    form.classList.add('view-mode');
    editBtn.style.display = 'block';
    actions.style.display = 'none';
    if(security) security.style.display = 'none';
  }
}

document.getElementById('profileUpdateForm')?.addEventListener('submit', async (e) => {
   e.preventDefault();
   const btn = e.target.querySelector('button[type="submit"]');
   if(btn) { btn.disabled = true; btn.textContent = 'SAVING...'; }

   try {
      const payload = {
         name: document.getElementById('profName').value,
         phone: document.getElementById('profPhone').value,
         city: document.getElementById('profCity').value,
         blood_type: document.getElementById('profBlood').value,
         emergency_contact_name: document.getElementById('profEmergencyName').value,
         emergency_contact_phone: document.getElementById('profEmergencyPhone').value,
      };

      // Handle Password
      const newPass = document.getElementById('newPass').value;
      if (newPass) {
         await AuthAPI.changePassword('', newPass); 
      }

      await AuthAPI.updateProfile(payload);
      
      // Update local user state
      const u = BloodAuth.getUser();
      u.name = payload.name;
      u.phone = payload.phone;
      u.city = payload.city;
      u.blood_type = payload.blood_type;
      u.emergency_contact_name = payload.emergency_contact_name;
      u.emergency_contact_phone = payload.emergency_contact_phone;
      BloodAuth.setUser(u);

      window.showToast("Profile Identity Updated!", "success");
      toggleProfileEdit(false);
      renderProfile();
      if(window.syncUserPersonalization) window.syncUserPersonalization();
   } catch (err) { 
      window.showToast(err.message, "error"); 
   } finally { 
      if(btn) { btn.disabled = false; btn.textContent = 'SAVE ALL CHANGES'; }
   }
});

window.closeCameraModal = function() {
   const modal = document.getElementById('cameraModal');
   if(modal) modal.style.display = 'none';
   const video = document.getElementById('webcamView');
   if (video && video.srcObject) {
       video.srcObject.getTracks().forEach(track => track.stop());
   }
};
