'use strict';
/* ============================================================
   BLOODLINK — HOSPITALS PAGE (Full API Integration)
   ============================================================ */

let hospitals = [];
let filteredHospitals = [];
let selectedBT = '';

let map = null;
let markers = [];
let userLocation = null;

// Load hospitals from API
async function loadHospitals() {
  try {
    document.getElementById('hospitalsList').innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted)">⏳ Loading hospitals...</div>';
    const params = new URLSearchParams(window.location.search);
    const urlBt = params.get('blood');
    if (urlBt) { selectedBT = urlBt; const el = document.getElementById('searchBloodType'); if (el) el.value = urlBt; }

    const res = await HospitalsAPI.getAll();
    hospitals = res.data;
    filteredHospitals = [...hospitals];

    initLeafletMap();
    renderInventorySummary();
    applyFilters();
  } catch (err) {
    document.getElementById('hospitalsList').innerHTML = `<div style="text-align:center;padding:40px;color:var(--red-primary)">❌ Failed to load: ${err.message}</div>`;
  }
}

function initLeafletMap() {
  const mapEl = document.getElementById('leafletMap');
  if (!mapEl || map) return;
  
  // Center on India
  map = L.map('leafletMap').setView([20.5937, 78.9629], 5);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);
  
  updateMapMarkers();
}

function updateMapMarkers() {
  if (!map) return;
  markers.forEach(m => map.removeLayer(m));
  markers = [];

  const list = filteredHospitals.length > 0 ? filteredHospitals : hospitals;
  
  list.forEach(h => {
    if (h.lat && h.lng) {
      const units = h.total_units || 0;
      const color = units > 2000 ? '#22c55e' : units > 500 ? '#eab308' : '#dc2626';
      
      const icon = L.divIcon({
        className: 'h-icon',
        html: `<div style="background:${color}; width:12px; height:12px; border-radius:50%; border:2px solid white; box-shadow:0 0 5px rgba(0,0,0,0.3)"></div>`,
        iconSize: [12, 12]
      });

      const m = L.marker([h.lat, h.lng], { icon }).addTo(map);
      m.bindPopup(`
        <div style="font-family:sans-serif; width:180px">
          <strong style="color:var(--navy)">${h.name}</strong><br>
          <span style="font-size:0.75rem">Stock: ${units} units</span><br>
          <button onclick="openModalById(${h.id})" style="margin-top:8px; width:100%; border:none; background:var(--red-primary); color:white; padding:5px; border-radius:4px; cursor:pointer">View Details</button>
        </div>
      `);
      markers.push(m);
    }
  });
}

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)));
}

function updateRecommendation(bt) {
  const wrap = document.getElementById('recommendationWrap');
  const content = document.getElementById('recommendationContent');
  if (!wrap || !content) return;

  if (filteredHospitals.length > 0) {
    let list = [...filteredHospitals];
    if (userLocation) {
      list.forEach(h => h.distance = calculateDistance(userLocation.lat, userLocation.lng, h.lat, h.lng));
      list.sort((a, b) => a.distance - b.distance);
    } else {
      list.sort((a, b) => (b.total_units || 0) - (a.total_units || 0));
    }

    const best = list[0];
    const distText = best.distance ? ` · 📍 ${best.distance.toFixed(1)} km` : '';
    wrap.style.display = 'block';
    content.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center">
        <div>
          <h2 style="color:white; margin:0">${best.name}</h2>
          <p style="color:rgba(255,255,255,0.8); margin:4px 0">📍 ${best.city}${distText}</p>
          <div style="margin-top:10px; background:rgba(255,255,255,0.1); padding:6px 12px; border-radius:6px; display:inline-block; font-size:13px">
            Recommended: ${bt ? best.inventory[bt] + ' ' + bt + ' units' : best.total_units + ' total units'}
          </div>
        </div>
        <button class="btn-primary" onclick="window.location.href='/request.html?hospital=${best.id}'" style="background:white; color:var(--red-primary)">Request Now →</button>
      </div>
    `;
    return;
  }
  wrap.style.display = 'none';
}

function applyFilters() {
  const city = document.getElementById('cityFilter')?.value || '';
  const bt = document.getElementById('searchBloodType')?.value || selectedBT;
  const search = document.getElementById('searchCity')?.value.toLowerCase().trim() || '';
  const sortBy = document.getElementById('sortBy')?.value;

  filteredHospitals = hospitals.filter(h => {
    if (city && h.city !== city) return false;
    if (search && !(h.name?.toLowerCase().includes(search)) && !(h.city?.toLowerCase().includes(search))) return false;
    if (bt && (!h.inventory || !(h.inventory[bt] > 0))) return false;
    return true;
  });

  if (sortBy === 'name') filteredHospitals.sort((a, b) => a.name.localeCompare(b.name));
  else if (sortBy === 'units') filteredHospitals.sort((a, b) => (b.total_units || 0) - (a.total_units || 0));

  updateMapMarkers();
  updateRecommendation(bt);
  renderList();
}

function renderInventorySummary() {
  const list = document.getElementById('invSummaryList');
  if (!list) return;
  const types = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
  const totals = {};
  types.forEach(t => totals[t] = hospitals.reduce((s, h) => s + (h.inventory[t] || 0), 0));
  const max = Math.max(...Object.values(totals), 1);
  list.innerHTML = types.map(t => {
    const pct = (totals[t] / max) * 100;
    const cls = pct > 50 ? 'aval' : pct > 20 ? 'low' : 'crit';
    return `<div class="is-item"><span class="is-type">${t}</span><div class="is-bar-wrap"><div class="is-bar ${cls}" style="width:${pct}%"></div></div><span class="is-units">${totals[t]}</span></div>`;
  }).join('');
}

function renderHospitalCard(h) {
  const types = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
  return `
    <div class="hospital-card" onclick="openModalById(${h.id})">
      <div class="hc-header">
        <div class="hc-icon">🏥</div>
        <div class="hc-info">
          <div class="hc-name">${h.name}</div>
          <div class="hc-meta"><span>📍 ${h.city}</span><span>📞 ${h.phone}</span></div>
        </div>
      </div>
      <div class="hc-blood-grid">
        ${types.map(t => {
          const units = parseInt(h.inventory[t] || 0);
          return `<div class="hbg-item ${units > 50 ? 'avail' : 'low'}"><span class="hbg-type">${t}</span><span class="hbg-units">${units}</span></div>`;
        }).join('')}
      </div>
    </div>`;
}

function renderList() {
  const list = document.getElementById('hospitalsList');
  if (!list) return;
  list.innerHTML = filteredHospitals.map(h => renderHospitalCard(h)).join('');
  const resEl = document.getElementById('resultsCount');
  if (resEl) resEl.textContent = `Showing ${filteredHospitals.length} hospitals`;
}

function openModal(h) {
  if (!h) return;
  const content = document.getElementById('modalContent');
  const types = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
  content.innerHTML = `
    <h2 style="margin-bottom:8px">${h.name}</h2>
    <p style="color:var(--text-muted); margin-bottom:20px">📍 ${h.address || h.city} · 📞 ${h.phone}</p>
    <div class="modal-inv-grid" style="display:grid; grid-template-columns:repeat(4,1fr); gap:10px">
      ${types.map(t => {
        const units = parseInt(h.inventory[t] || 0);
        return `<div style="background:#f8f9fa; padding:10px; border-radius:8px; text-align:center"><strong>${t}</strong><br>${units}</div>`;
      }).join('')}
    </div>
    <div style="margin-top:20px; display:flex; gap:10px">
      <a href="/request.html?hospital=${h.id}" class="btn-primary" style="flex:1; text-align:center; text-decoration:none">Request Blood</a>
      <button class="btn-outline-sm" onclick="document.getElementById('hospitalModal').style.display='none'">Close</button>
    </div>`;
  document.getElementById('hospitalModal').style.display = 'flex';
}
window.openModalById = (id) => openModal(hospitals.find(h => h.id == id));

// Events
document.getElementById('btnLocate')?.addEventListener('click', () => {
  if (!navigator.geolocation) return window.showToast('GPS not supported', 'error');
  window.showToast('📍 Finding your location...', 'info');
  navigator.geolocation.getCurrentPosition(pos => {
    userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    if (map) map.flyTo([userLocation.lat, userLocation.lng], 13);
    applyFilters();
    window.showToast('✅ Location set. Recommending nearest hospitals.', 'success');
  }, () => window.showToast('Location denied', 'warning'));
});

document.getElementById('searchBtn')?.addEventListener('click', applyFilters);
document.getElementById('applyFilters')?.addEventListener('click', applyFilters);
document.getElementById('btnList')?.addEventListener('click', () => {
    document.getElementById('btnList').classList.add('active');
    document.getElementById('btnMap').classList.remove('active');
    document.getElementById('listView').style.display = 'block';
    document.getElementById('mapView').style.display = 'none';
});
document.getElementById('btnMap')?.addEventListener('click', () => {
    document.getElementById('btnMap').classList.add('active');
    document.getElementById('btnList').classList.remove('active');
    document.getElementById('listView').style.display = 'none';
    document.getElementById('mapView').style.display = 'block';
    if (map) setTimeout(() => map.invalidateSize(), 200);
});

// Initialize with safety retry for Leaflet L global
function safeInit() {
  const mapEl = document.getElementById('leafletMap');
  if (!mapEl) return;

  if (typeof L === 'undefined') {
    // If it's been more than 5 seconds, attempt to force-inject the script
    if (!window.leafletRetryCount) window.leafletRetryCount = 0;
    window.leafletRetryCount++;
    
    if (window.leafletRetryCount > 20) {
        console.error('Map Engine: Leaflet failed to load after multiple retries. CSP or Network block suspect.');
        document.getElementById('hospitalsList').innerHTML = '<div style="text-align:center;padding:40px;color:var(--red-primary)">❌ Map engine failed to initialize. Please check your internet connection or security settings.</div>';
        return;
    }

    console.warn(`Map Engine: Waiting for Leaflet library (Attempt ${window.leafletRetryCount})...`);
    setTimeout(safeInit, 250);
    return;
  }
  
  console.log('✅ Map Engine: Leaflet library detected. Initializing...');
  loadHospitals();
}
safeInit();
