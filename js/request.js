'use strict';
/* ============================================================
   BLOODLINK — REQUEST PAGE (Full API Integration)
   ============================================================ */

let hospitals = [];
let selectedBT = 'O+';
let units = 1;

// Load hospitals for select
async function loadHospitals() {
  try {
    const res = await HospitalsAPI.getAll();
    hospitals = res.data;
    const sel = document.getElementById('reqHospital');
    if (sel) {
      hospitals.forEach(h => {
        const opt = document.createElement('option');
        opt.value = h.id;
        opt.textContent = `${h.name} — ${h.city}`;
        sel.appendChild(opt);
      });
    }
    // URL param
    const params = new URLSearchParams(window.location.search);
    const hid = params.get('hospital');
    if (hid && sel) sel.value = hid;
    updateAvailPreview(selectedBT);
  } catch (err) { console.warn('Hospital load error:', err.message); }
}

// ---- URGENCY ----
document.querySelectorAll('.urgency-card').forEach(card => {
  card.addEventListener('click', () => { document.querySelectorAll('.urgency-card').forEach(c => c.classList.remove('selected')); card.classList.add('selected'); card.querySelector('input[type="radio"]').checked = true; });
});

// ---- BLOOD TYPE PICKER ----
document.querySelectorAll('.btp-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.btp-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedBT = btn.dataset.bt;
    document.getElementById('reqBloodType').value = selectedBT;
    updateAvailPreview(selectedBT);
  });
});

// ---- UNITS COUNTER ----
document.getElementById('unitsDown')?.addEventListener('click', () => { if (units > 1) { units--; document.getElementById('unitsDisplay').textContent = units; document.getElementById('reqUnits').value = units; } });
document.getElementById('unitsUp')?.addEventListener('click', () => { if (units < 20) { units++; document.getElementById('unitsDisplay').textContent = units; document.getElementById('reqUnits').value = units; } });

// ---- AVAILABILITY PREVIEW ----
function updateAvailPreview(bt) {
  const container = document.getElementById('availPreview');
  if (!container || !hospitals.length) return;
  const totals = {};
  const types = bt ? [bt, ...['A+','B+','O+','AB+'].filter(t => t !== bt).slice(0, 3)] : ['O+','A+','B+','AB+'];
  types.forEach(t => { totals[t] = hospitals.reduce((s, h) => s + (h.inventory[t] || 0), 0); });
  const maxUnits = Math.max(...Object.values(totals), 1);
  container.innerHTML = types.map(t => {
    const pct = Math.min((totals[t] / maxUnits) * 100, 100);
    const color = pct >= 50 ? '#22c55e' : pct >= 20 ? '#f59e0b' : '#ef4444';
    return `<div class="ap-item"><span class="ap-type">${t}</span><div class="ap-bar-wrap"><div class="ap-bar" style="width:${pct}%;background:${color}"></div></div><span class="ap-units">${totals[t].toLocaleString('en-IN')} units</span></div>`;
  }).join('');
}

// ---- RECENT REQUESTS (static for demo) ----
(function() {
  const container = document.getElementById('recentRequests');
  if (!container) return;
  container.innerHTML = [
    { bt: 'O−', units: 3, hospital: 'AIIMS Delhi', level: 'critical', time: '12 min ago' },
    { bt: 'B−', units: 2, hospital: 'Apollo Chennai', level: 'urgent', time: '28 min ago' },
    { bt: 'AB−', units: 4, hospital: 'Fortis Bangalore', level: 'urgent', time: '1 hr ago' },
  ].map(r => `<div class="rr-item ${r.level}"><div class="rr-title">🩸 ${r.bt} — ${r.units} unit${r.units>1?'s':''}</div><div class="rr-meta">🏥 ${r.hospital}</div><div class="rr-time">⏱ ${r.time}</div></div>`).join('');
})();

// Set tomorrow as default datetime
const dtInput = document.getElementById('reqNeededBy');
if (dtInput) { const t = new Date(); t.setDate(t.getDate()+1); t.setHours(10,0,0,0); dtInput.value = t.toISOString().slice(0,16); }

// ---- SUBMIT ----
document.getElementById('requestForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const btn = document.getElementById('submitRequest');
  const btnText = document.getElementById('reqBtnText');

  const patientName = document.getElementById('reqPatientName')?.value.trim();
  const contactName = document.getElementById('reqContactName')?.value.trim();
  const phone = document.getElementById('reqPhone')?.value.trim();
  const city = document.getElementById('reqCity')?.value;

  if (!patientName || !contactName || !phone || !city) { window.showToast('Please fill all required fields', 'error'); return; }

  const user = BloodAuth.getUser();
  if (!user) { window.showToast('Please sign in to submit a blood request', 'warning'); setTimeout(() => window.location.href = '/login.html', 1500); return; }

  btn.disabled = true; btnText.textContent = '⏳ Broadcasting...';

  try {
    const urgency = document.querySelector('input[name="urgency"]:checked')?.value || 'urgent';
    const data = await RequestsAPI.create({
      patientName, contactName, phone,
      bloodType: selectedBT,
      unitsNeeded: units,
      urgency,
      purpose: document.getElementById('reqPurpose')?.value,
      hospitalId: document.getElementById('reqHospital')?.value || null,
      city,
      notes: document.getElementById('reqNotes')?.value,
      broadcast: document.getElementById('broadcastToggle')?.checked
    });
    document.getElementById('reqId').textContent = data.data.requestId;
    document.getElementById('matchCount').textContent = data.data.matchedDonors;
    document.getElementById('successModal').style.display = 'flex';
  } catch (err) { window.showToast(err.message, 'error'); }
  finally { btn.disabled = false; btnText.textContent = '🚨 Submit Blood Request'; }
});

loadHospitals();
