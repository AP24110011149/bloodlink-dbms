'use strict';
/* ============================================================
   BLOODLINK — ADMIN DASHBOARD (Full API Integration)
   ============================================================ */

if (!requireAuth(['admin', 'staff'])) throw new Error('Not authorized');

const user = BloodAuth.getUser();
let statsData = null;

// ---- SIDEBAR NAV ----
document.querySelectorAll('.sb-link').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    const panelId = link.dataset.panel;
    document.querySelectorAll('.sb-link').forEach(l => l.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    link.classList.add('active');
    document.getElementById('panel' + panelId.charAt(0).toUpperCase() + panelId.slice(1))?.classList.add('active');
    renderPanel(panelId);
  });
});

function renderPanel(name) {
  switch(name) {
    case 'overview': renderOverview(); break;
    case 'inventory': renderInventory(); break;
    case 'users': renderUsers(); break;
    case 'requests': renderRequests(); break;
    case 'hospitals': renderHospitalRegistry(); break;
    case 'audit': renderAudit(); break;
    case 'notifications': renderNotifications(); break;
  }
}

// ---- OVERVIEW ----
async function renderOverview() {
  try {
    const res = await AdminAPI.getStats();
    statsData = res.data;

    // Update stat boxes
    document.getElementById('statAdminDonors').textContent = statsData.totalDonors.toLocaleString('en-IN');
    document.getElementById('statAdminHospitals').textContent = statsData.totalHospitals;
    document.getElementById('statAdminUnits').textContent = statsData.totalUnits.toLocaleString('en-IN');
    document.getElementById('statAdminLives').textContent = statsData.livesSaved.toLocaleString('en-IN');
    document.getElementById('statAdminRequests').textContent = statsData.pendingRequests;
    document.getElementById('statAdminAppts').textContent = statsData.appointmentsToday;

    drawDonationsChart(statsData.monthlyDonations);
    drawBloodTypeChart(statsData.bloodTypeDistribution);
    renderHeatmap(statsData.cityInventory);

    // Expiry alerts
    const expiryRes = await AdminAPI.getExpiry();
    renderExpiryTable(expiryRes.data);
  } catch (err) {
    window.showToast('Failed to load analytics: ' + err.message, 'error');
  }
}

function drawDonationsChart(monthly) {
  const canvas = document.getElementById('donationsChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.offsetWidth;
  const W = canvas.width, H = 180;
  const data = monthly || [];
  const counts = data.map(d => d.count);
  const labels = data.map(d => d.month.slice(5));
  const max = Math.max(...counts, 1);
  const pad = { l: 40, r: 20, t: 20, b: 40 };
  const bw = data.length ? (W - pad.l - pad.r) / data.length : 60;
  ctx.clearRect(0, 0, W, H);
  for (let i = 0; i <= 4; i++) { const y = pad.t + (i / 4) * (H - pad.t - pad.b); ctx.strokeStyle = 'rgba(0,0,0,0.06)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke(); }
  data.forEach((d, i) => {
    const val = d.count, barH = ((val / max) * (H - pad.t - pad.b));
    const x = pad.l + i * bw + bw * 0.15, y = H - pad.b - barH, bW = bw * 0.7;
    const grad = ctx.createLinearGradient(x, y, x, H - pad.b);
    grad.addColorStop(0, '#C02020'); grad.addColorStop(1, 'rgba(192,32,32,0.3)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.roundRect(x, y, bW, Math.max(barH, 3), [4,4,0,0]); ctx.fill();
    ctx.fillStyle = '#8888AA'; ctx.font = '10px DM Sans, system-ui'; ctx.textAlign = 'center';
    ctx.fillText(labels[i], x + bW / 2, H - pad.b + 14);
  });
}

function drawBloodTypeChart(dist) {
  const canvas = document.getElementById('bloodTypeChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.offsetWidth;
  const W = canvas.width, H = 180;
  const cx = W / 2, cy = H / 2, r = Math.min(cx, cy) - 20;
  const colors = ['#C02020','#E03030','#8B0000','#1A1A2E','#0F3460','#4A4A6A','#6B7280','#9CA3AF'];
  const data = dist || [];
  const total = data.reduce((s, d) => s + d.total, 0) || 1;
  let start = -Math.PI / 2;
  ctx.clearRect(0, 0, W, H);
  data.forEach((d, i) => {
    const angle = (d.total / total) * Math.PI * 2;
    ctx.fillStyle = colors[i % colors.length]; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, start, start + angle); ctx.closePath(); ctx.fill();
    start += angle;
  });
  ctx.fillStyle = 'white'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1A1A2E'; ctx.font = 'bold 14px Playfair Display, serif'; ctx.textAlign = 'center';
  ctx.fillText(total.toLocaleString('en-IN'), cx, cy);
  ctx.font = '10px DM Sans, system-ui'; ctx.fillStyle = '#8888AA'; ctx.fillText('Units', cx, cy + 14);
}

function renderHeatmap(cityInv) {
  const grid = document.getElementById('heatmapGrid');
  if (!grid) return;
  const data = cityInv || [];
  grid.innerHTML = data.map(c => {
    const level = c.total_units > 3000 ? 'h-high' : c.total_units > 1000 ? 'h-mid' : 'h-low';
    const status = level === 'h-high' ? '● Sufficient' : level === 'h-mid' ? '● Moderate' : '● Critical Need';
    return `<div class="heatmap-city ${level}"><div class="hm-city">📍 ${c.city}</div><div class="hm-units">${(c.total_units||0).toLocaleString('en-IN')}</div><div class="hm-label">units available</div><div class="hm-status">${status}</div></div>`;
  }).join('');
}

function renderExpiryTable(expiry) {
  const tbody = document.getElementById('expiryTableBody');
  const header = document.getElementById('expiryAlertHeader');
  if (!tbody) return;

  const urgent = expiry.filter(e => Math.floor((new Date(e.expiry_date) - new Date()) / (1000 * 60 * 60 * 24)) <= 2).length;
  
  if (header) {
    if (expiry.length === 0) {
      header.style.color = '#059669';
      header.textContent = '● Inventory Stable: No units expiring soon';
    } else if (urgent > 0) {
      header.style.color = '#dc2626';
      header.textContent = `● Critical: ${urgent} units expiring within 48h`;
    } else {
      header.style.color = '#d97706';
      header.textContent = `● Monitoring: ${expiry.length} units approaching expiry`;
    }
  }

  if (!expiry.length) { tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:20px">No expiring blood in the next 7 days ✅</td></tr>'; return; }
  tbody.innerHTML = expiry.map(e => {
    const daysLeft = Math.floor((new Date(e.expiry_date) - new Date()) / (1000 * 60 * 60 * 24));
    return `<tr>
      <td><strong>${e.hospital_name}</strong></td>
      <td><span class="status-pill approved">${e.blood_type}</span></td>
      <td>${e.units} units</td>
      <td>${e.expiry_date}</td>
      <td><span class="status-pill ${daysLeft <= 2 ? 'pending' : 'completed'}">${daysLeft} days</span></td>
      <td><button class="btn-sm-outline" style="font-size:0.78rem;padding:6px 12px" onclick="window.showToast('Transfer initiated 🔄','info')">Transfer</button></td>
    </tr>`;
  }).join('');
}

// ---- INVENTORY ----
async function renderInventory() {
  const grid = document.getElementById('inventoryHospitalGrid');
  if (!grid) return;
  grid.innerHTML = '<p style="text-align:center;padding:40px;color:var(--text-muted)">⏳ Loading inventory...</p>';
  try {
    const res = await AdminAPI.getInventory();
    const data = res.data;
    const types = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
    const max = { 'A+':600,'A-':200,'B+':200,'B-':50,'O+':800,'O-':100,'AB+':300,'AB-':100 };
    grid.innerHTML = data.map(h => {
      const totalUnits = Object.values(h.inventory||{}).reduce((a,b)=>a+b,0);
      return `<div class="inv-hosp-card">
        <div class="ihc-header"><div><div class="ihc-name">🏥 ${h.name}</div><div class="ihc-city">📍 ${h.city}</div></div>
        <div class="ihc-actions"><button class="btn-sm-outline" onclick="window.showToast('Editing ${h.name}…','info')">Edit</button><button class="btn-sm-outline" onclick="window.showToast('Report exported!','success')">Export</button></div></div>
        <div class="inv-blood-grid">
          ${types.map(t => { const u=h.inventory[t]||0; const pct=Math.min((u/(max[t]||300))*100,100); const cls=pct>=40?'avail':pct>=15?'low':'crit'; return `<div class="ibg-item"><span class="ibg-type">${t}</span><div class="ibg-bar-wrap"><div class="ibg-bar ${cls}" style="height:${pct}%"></div></div><span class="ibg-units">${u}</span></div>`; }).join('')}
        </div>
        <div style="margin-top:14px"><span style="font-size:0.82rem;color:var(--text-muted)">Total: <strong style="color:var(--navy)">${totalUnits.toLocaleString('en-IN')} units</strong></span></div>
      </div>`;
    }).join('');
  } catch (err) { grid.innerHTML = `<p style="color:var(--red-primary);text-align:center;padding:40px">${err.message}</p>`; }
}

// ---- USERS ----
async function renderUsers() {
  const tbody = document.getElementById('usersTableBody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:20px">⏳ Loading users...</td></tr>';
  try {
    const params = {};
    const role = document.getElementById('roleFilter')?.value;
    const search = document.getElementById('userSearch')?.value;
    if (role) params.role = role;
    if (search) params.search = search;
    const res = await AdminAPI.getUsers(params);
    const users = res.data;
    const roleColors = { donor: '#22c55e', patient: '#3b82f6', staff: '#f59e0b', admin: '#8b5cf6' };
    tbody.innerHTML = users.map(u => `<tr>
      <td>#${u.id}</td>
      <td><strong>${u.name}</strong></td>
      <td style="color:var(--text-muted)">${u.email}</td>
      <td><span class="status-pill" style="background:${roleColors[u.role]}20;color:${roleColors[u.role]}">${u.role}</span></td>
      <td><span class="status-pill approved">${u.blood_type || '—'}</span></td>
      <td><span class="status-pill ${u.is_active ? 'completed' : 'pending'}">${u.is_active ? 'Active' : 'Suspended'}</span></td>
      <td style="color:var(--text-muted);font-size:0.82rem">${u.created_at?.slice(0,10)}</td>
      <td>
        <button class="btn-sm-outline" onclick="window.showToast('Viewing user #${u.id}…','info')" style="font-size:0.75rem;padding:5px 10px">View</button>
        ${user.role === 'admin' ? `<button class="${u.is_active ? 'btn-sm-danger' : 'btn-sm-outline'}" onclick="toggleUser(${u.id},${!u.is_active})" style="font-size:0.75rem;padding:5px 10px;margin-left:4px">${u.is_active ? 'Suspend' : 'Activate'}</button>` : ''}
      </td>
    </tr>`).join('') || '<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:20px">No users found</td></tr>';
} catch (err) { tbody.innerHTML = `<tr><td colspan="8" style="color:var(--red-primary);text-align:center;padding:20px">${err.message}</td></tr>`; }
}
window.toggleUser = async (id, isActive) => {
  try { 
    // Optimistic UI updates
    const btn = document.querySelector(`button[onclick="toggleUser(${id},${!isActive})"]`);
    if (btn) {
       const row = btn.closest('tr');
       if (row) {
         const cells = row.querySelectorAll('td');
         if (cells.length > 5) {
           cells[5].innerHTML = `<span class="status-pill ${!isActive ? 'completed' : 'pending'}">${!isActive ? 'Active' : 'Suspended'}</span>`;
         }
       }
       btn.className = !isActive ? 'btn-sm-danger' : 'btn-sm-outline';
       btn.textContent = !isActive ? 'Suspend' : 'Activate';
       btn.setAttribute('onclick', `toggleUser(${id},${isActive})`);
    }

    await AdminAPI.toggleUser(id, isActive); 
    window.showToast(`User ${!isActive ? 'activated' : 'suspended'}`, 'success'); 
    updateSidebarBadges();
  } catch (err) { window.showToast(err.message, 'error'); }
};
document.getElementById('userSearch')?.addEventListener('input', () => renderUsers());
document.getElementById('roleFilter')?.addEventListener('change', () => renderUsers());

// ---- REQUESTS ----
async function renderRequests() {
  const tbody = document.getElementById('requestsTableBody');
  if (!tbody) return;
  try {
    const res = await RequestsAPI.getMyRequests();
    const requests = res.data;
    const urgColors = { critical: '#dc2626', urgent: '#d97706', planned: '#16a34a' };
    tbody.innerHTML = requests.map(r => `<tr>
      <td style="color:var(--red-primary);font-weight:700">BL-${r.id}</td>
      <td><strong>${r.patient_name}</strong></td>
      <td><span class="status-pill approved">${r.blood_type}</span></td>
      <td>${r.units_needed} units</td>
      <td>${r.hospital_name || r.city}</td>
      <td><span style="color:${urgColors[r.urgency]};font-weight:700;font-size:0.8rem">${r.urgency.toUpperCase()}</span></td>
      <td><span class="status-pill ${r.status==='Fulfilled'?'completed':r.status==='Approved'?'approved':'pending'}">${r.status}</span></td>
      <td style="color:var(--text-muted);font-size:0.82rem">${timeAgo(r.created_at)}</td>
      <td>
        ${r.status === 'Pending' ? `<button class="btn-view-hosp" onclick="approveRequest(${r.id})" data-request-id="${r.id}" style="font-size:0.75rem;padding:6px 12px">Approve</button>` : ''}
        ${r.status === 'Approved' ? `<button class="btn-view-hosp" onclick="fulfillRequest(${r.id})" data-request-id="${r.id}" style="font-size:0.75rem;padding:6px 12px;background:var(--navy)">Fulfill</button>` : ''}
      </td>
    </tr>`).join('') || '<tr><td colspan="9" style="text-align:center;color:var(--text-muted);padding:20px">No requests found</td></tr>';
  } catch (err) { window.showToast(err.message, 'error'); }
}
window.approveRequest = async (id) => { 
  try { 
    // API
    await RequestsAPI.updateStatus(id, 'Approved'); 
    // Optimistic UI updates
    const btn = document.querySelector(`button[data-request-id="${id}"]`);
    if (btn) {
      const row = btn.closest('tr');
      if (row) {
        row.querySelectorAll('td')[6].innerHTML = `<span class="status-pill approved">Approved</span>`;
        row.querySelectorAll('td')[8].innerHTML = `<button class="btn-view-hosp" onclick="fulfillRequest(${id})" data-request-id="${id}" style="font-size:0.75rem;padding:6px 12px;background:var(--navy)">Fulfill</button>`;
      }
    }
    
    window.showToast('Request approved ✅', 'success');
    updateSidebarBadges();
    renderOverview();
  } catch (err) { window.showToast(err.message, 'error'); } 
};
window.fulfillRequest = async (id) => { 
  try { 
    // API
    await RequestsAPI.updateStatus(id, 'Fulfilled'); 
    // Optimistic UI updates
    const btn = document.querySelector(`button[data-request-id="${id}"]`);
    if (btn) {
      const row = btn.closest('tr');
      if (row) {
        row.querySelectorAll('td')[6].innerHTML = `<span class="status-pill completed">Fulfilled</span>`;
        row.querySelectorAll('td')[8].innerHTML = '';
      }
    }

    window.showToast('Request marked as fulfilled ✅', 'success'); 
    updateSidebarBadges();
    renderOverview();
  } catch (err) { window.showToast(err.message, 'error'); } 
};

// ---- HOSPITALS REGISTRY ----
async function renderHospitalRegistry() {
  const grid = document.getElementById('hospitalRegistryGrid');
  if (!grid) return;
  try {
    const res = await HospitalsAPI.getAll();
    grid.innerHTML = res.data.map(h => `<div class="hosp-reg-card">
      <div class="hrc-name">🏥 ${h.name}</div>
      <div class="hrc-meta"><span>📍 ${h.city}</span><span>📞 ${h.phone}</span><span>⏰ ${h.operating_hours}</span></div>
      <div class="hrc-stats">
        <div class="hrc-stat"><span class="hrc-stat-n">${h.total_units.toLocaleString('en-IN')}</span><span class="hrc-stat-l">Total Units</span></div>
        <div class="hrc-stat"><span class="hrc-stat-n">8</span><span class="hrc-stat-l">Blood Types</span></div>
        <div class="hrc-stat"><span class="hrc-stat-n">24/7</span><span class="hrc-stat-l">Available</span></div>
      </div>
      <div class="hrc-actions">
        <button class="btn-sm-outline" onclick="window.showToast('Edit coming in v1.1','info')">Edit</button>
        <a href="/hospitals.html" class="btn-sm-outline" style="text-decoration:none;padding:8px 16px;display:inline-flex;align-items:center">View</a>
      </div>
    </div>`).join('');
  } catch (err) { grid.innerHTML = `<p style="color:var(--red-primary)">${err.message}</p>`; }
}

// ---- AUDIT ----
async function renderAudit() {
  const list = document.getElementById('auditList');
  if (!list) return;
  list.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px">⏳ Loading...</p>';
  try {
    const res = await AdminAPI.getAuditLogs();
    const typeMap = { REGISTER: 'create', LOGIN: 'login', CREATE_REQUEST: 'create', UPDATE_REQUEST_STATUS: 'update', UPDATE_INVENTORY: 'update', SUSPEND_USER: 'delete', ACTIVATE_USER: 'update', SEED_DATABASE: 'update' };
    const iconMap = { REGISTER: '👤', LOGIN: '🔐', CREATE_REQUEST: '🩸', UPDATE_REQUEST_STATUS: '📋', UPDATE_INVENTORY: '📦', SUSPEND_USER: '🗑️', ACTIVATE_USER: '✅', SEED_DATABASE: '🗄️' };
    list.innerHTML = res.data.map(log => `
      <div class="audit-item">
        <div class="audit-icon">${iconMap[log.action] || '📝'}</div>
        <div class="audit-content">
          <div class="audit-action">${log.action.replace(/_/g, ' ')}</div>
          <div class="audit-detail">${log.detail || ''} ${log.user_name ? '· by ' + log.user_name : ''}</div>
        </div>
        <span class="audit-badge ${typeMap[log.action] || 'update'}">${typeMap[log.action] || 'update'}</span>
        <div class="audit-time">${timeAgo(log.created_at)}</div>
      </div>
    `).join('');
  } catch (err) { list.innerHTML = `<p style="color:var(--red-primary);text-align:center">${err.message}</p>`; }
}

// ---- NOTIFICATIONS ----
async function renderNotifications() {
  const container = document.getElementById('notifTemplates');
  if (!container) return;
  const templates = [
    { title: '🔔 Eligibility Reminder', ch: 'Email + SMS', sub: '[BloodLink] You can donate again!', body: 'Hi {{donor_name}}, your 90-day donation cooldown is over! You are now eligible to donate blood. Book your appointment at {{hospital_name}} today.' },
    { title: '🚨 Urgent Donor Alert', ch: 'SMS + Push', sub: '[URGENT] Blood needed near you', body: 'Dear {{donor_name}}, {{hospital_name}} urgently needs {{blood_type}} blood ({{units}} units). Reply YES to confirm.' },
    { title: '🏅 Badge Achievement', ch: 'Email', sub: 'You\'ve unlocked the {{badge_name}} Badge! 🎉', body: 'Dear {{donor_name}}, Congratulations! You\'ve donated {{donation_count}} times and earned the {{badge_name}} Badge.' },
  ];
  container.innerHTML = templates.map((t, i) => `<div class="nt-card">
    <div class="nt-header"><div class="nt-title">${t.title}</div><span class="status-pill approved">${t.ch}</span></div>
    <input type="text" class="nt-subject" value="${t.sub}" />
    <textarea class="nt-body">${t.body}</textarea>
    <div style="display:flex;gap:10px;margin-top:12px">
      <button class="btn-primary" style="font-size:0.85rem;padding:10px 20px" onclick="window.showToast('Template saved!','success')">Save</button>
      <button class="btn-sm-outline" onclick="window.showToast('Test notification sent to your email','info')">Send Test</button>
    </div>
  </div>`).join('');
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff/60000), h = Math.floor(diff/3600000), d = Math.floor(diff/86400000);
  if (m < 1) return 'Just now'; if (m < 60) return `${m}m ago`; if (h < 24) return `${h}h ago`; return `${d}d ago`;
}

const POLL_INTERVAL = 15000; // 15 seconds
let pollingActive = true;

async function refreshCurrentPanel() {
  const activeLink = document.querySelector('.sb-link.active');
  const panelId = activeLink ? activeLink.dataset.panel : 'overview';
  renderPanel(panelId);
}

async function updateSidebarBadges() {
  try {
    const notifRes = await NotificationsAPI.getAll();
    const notifBadge = document.getElementById('notifBadge');
    if (notifBadge) {
      const unread = notifRes.data?.filter(n => !n.is_read).length || notifRes.unread || 0;
      notifBadge.textContent = unread;
      notifBadge.style.display = unread > 0 ? 'inline-block' : 'none';
    }
  } catch(e) {}

  try {
     const res = await AdminAPI.getStats();
     const stats = res.data;
     if (stats) {
       const reqBadge = document.getElementById('reqBadge');
       if (reqBadge) { 
         reqBadge.textContent = stats.pendingRequests; 
         reqBadge.style.display = stats.pendingRequests > 0 ? 'inline-block' : 'none'; 
       }
       // Update overview numbers too
       const ovReq = document.getElementById('statAdminRequests');
       if (ovReq) ovReq.textContent = stats.pendingRequests;
     }
  } catch(e) {}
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

async function triggerTestEmail() {
  const type = document.getElementById('testEmailType').value;
  const email = document.getElementById('testEmailAddr').value;
  
  if (window.showToast) window.showToast(`Attempting to send ${type} alert...`, 'info');
  
  try {
    const res = await apiFetch('/admin/test-email', {
      method: 'POST',
      body: JSON.stringify({ type, email })
    });
    
    if (res.success) {
      if (window.showToast) window.showToast(`Test ${type} email sent! 🚀`, 'success');
    } else {
      throw new Error(res.error || 'Test failed');
    }
  } catch (err) {
    if (window.showToast) window.showToast(err.message, 'error');
  }
}

renderOverview();
