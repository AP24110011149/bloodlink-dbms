'use strict';

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Auth Guard (Admin or Staff)
    if (!requireAuth(['staff', 'admin'])) return;

    const user = BloodAuth.getUser();
    let dashboardData = null;

    // --- Selectors ---
    const sidebarLinks = document.querySelectorAll('.sb-link');
    const panels = document.querySelectorAll('.panel');

    async function init() {
        // Explicitly show overview on load
        sidebarLinks.forEach(l => l.classList.remove('active'));
        const overviewLink = document.querySelector('[data-panel="overview"]');
        if(overviewLink) overviewLink.classList.add('active');
        
        panels.forEach(p => p.classList.remove('active'));
        const overviewPanel = document.getElementById('panelOverview');
        if(overviewPanel) overviewPanel.classList.add('active');

        await refreshAllData();
        setupEventListeners();
        
        // Update basic identity info
        const userNameEl = document.getElementById('userName');
        if (userNameEl) userNameEl.textContent = user.name;
        
        const staffNameEl = document.getElementById('staffName');
        if (staffNameEl) staffNameEl.textContent = user.name.split(' ')[0];
    }

    async function refreshAllData() {
        try {
            const result = await HospitalDashboardAPI.getOverview();
            dashboardData = result.data;
            
            updateOverview();
            updateInventoryGrid();
            
            // All these are handled by the centralized API client now
            const [appts, reqs, donors, logs] = await Promise.all([
                HospitalDashboardAPI.getAppointments(),
                HospitalDashboardAPI.getPatients(),
                HospitalDashboardAPI.getDonors(),
                HospitalDashboardAPI.getLogs()
            ]);

            renderAppointments(appts.data);
            renderRequests(reqs.data);
            renderDonors(donors.data);
            renderLogs(logs.data);
            
        } catch (err) {
            console.error('Data refresh failed:', err);
            window.showToast(err.message, 'error');
        }
    }

    // Polling and state sync variables
    const POLL_INTERVAL = 15000;
    let pollingActive = true;

    async function pollForUpdates() {
        if (!pollingActive) return;
        try {
            await refreshAllData(); // Re-render panels
            updateSidebarBadges();  // Sidebar counts
        } catch(e) {}
    }

    const pollTimer = setInterval(pollForUpdates, POLL_INTERVAL);
    
    document.addEventListener('visibilitychange', () => {
        pollingActive = !document.hidden;
        if (!document.hidden) pollForUpdates();
    });

    function setupEventListeners() {
        sidebarLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const panelId = link.dataset.panel;
                sidebarLinks.forEach(l => l.classList.remove('active'));
                link.classList.add('active');
                panels.forEach(p => p.classList.remove('active'));
                const targetPanel = document.getElementById('panel' + panelId.charAt(0).toUpperCase() + panelId.slice(1));
                if(targetPanel) targetPanel.classList.add('active');
            });
        });

        document.getElementById('inventoryForm')?.addEventListener('submit', handleInventoryUpdate);
    }

    function updateOverview() {
        const d = dashboardData;
        const hName = document.getElementById('hName'); if(hName) hName.textContent = d.hospital.name;
        const setHName = document.getElementById('setHName'); if(setHName) setHName.textContent = d.hospital.name;
        const setHCity = document.getElementById('setHCity'); if(setHCity) setHCity.textContent = d.hospital.city + ', ' + d.hospital.state;
        const desc = document.getElementById('hospitalDesc'); if(desc) desc.textContent = `Operating Command for ${d.hospital.name}`;
        
        const statUnits = document.getElementById('statUnits'); if(statUnits) statUnits.textContent = d.totalUnits;
        const statToday = document.getElementById('statTodayAppts'); if(statToday) statToday.textContent = d.todayAppts;
        const statPending = document.getElementById('statPendingReq'); if(statPending) statPending.textContent = d.pendingRequests;
        const statDonations = document.getElementById('statTotalDonations'); if(statDonations) statDonations.textContent = d.totalDonations;

        const apptCount = document.getElementById('apptCount'); if(apptCount) apptCount.textContent = d.todayAppts;
        const reqCount = document.getElementById('reqCount'); if(reqCount) reqCount.textContent = d.pendingRequests;
    }

    function updateInventoryGrid() {
        const grid = document.getElementById('inventoryGrid');
        if (!grid) return;
        grid.innerHTML = '';
        const types = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
        const invMap = {};
        dashboardData.inventory.forEach(i => invMap[i.blood_type] = i.units_available);

        types.forEach(type => {
            const units = invMap[type] || 0;
            const status = units < 50 ? 'critical' : units < 200 ? 'low' : 'available';
            const card = document.createElement('div');
            card.className = `inventory-card ${status}`;
            card.innerHTML = `<div class="ic-type">${type}</div><div class="ic-units">${units} <span>units</span></div><div class="ic-status">${status.toUpperCase()}</div><div class="ic-pulse"></div>`;
            card.onclick = () => {
                const inpType = document.getElementById('invType');
                const inpUnits = document.getElementById('invUnits');
                if (inpType) inpType.value = type;
                if (inpUnits) inpUnits.value = units;
                const invLink = document.querySelector('[data-panel="inventory"]');
                if (invLink) invLink.click();
            };
            grid.appendChild(card);
        });
    }

    function renderAppointments(appts) {
        const tbody = document.getElementById('apptTableBody');
        const overviewSlots = document.getElementById('overviewSlots');
        if (!tbody || !overviewSlots) return;
        tbody.innerHTML = '';
        overviewSlots.innerHTML = '';

        if(!appts.length) {
            tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">No appointments found.</td></tr>';
            overviewSlots.innerHTML = '<p class="empty-msg">No appointments scheduled.</p>';
            return;
        }

        appts.forEach(appt => {
            const row = document.createElement('tr');
            row.innerHTML = `<td><div class="user-info"><strong>${appt.donor_name}</strong><span>${appt.donor_phone}</span></div></td><td><span class="bt-pill">${appt.blood_type}</span></td><td>${new Date(appt.appointment_date).toLocaleDateString('en-IN')} @ ${appt.appointment_time}</td><td><span class="status-badge ${appt.status}">${appt.status}</span></td><td>${appt.status === 'confirmed' ? `<button class="btn-sm-primary" onclick="updateApptStatus(${appt.id}, 'completed')">Complete ✓</button><button class="btn-sm-ghost" onclick="updateApptStatus(${appt.id}, 'no_show')">No Show</button>` : '—'}</td>`;
            tbody.appendChild(row);

            if(appt.appointment_date === new Date().toISOString().split('T')[0] && appt.status === 'confirmed') {
                const item = document.createElement('div');
                item.className = 'mini-item';
                item.innerHTML = `<div class="mi-icon">🩸</div><div class="mi-content"><strong>${appt.donor_name} (${appt.blood_type})</strong><span>Slot: ${appt.appointment_time}</span></div><button class="mi-btn" onclick="updateApptStatus(${appt.id}, 'completed')">✓</button>`;
                overviewSlots.appendChild(item);
            }
        });
    }

    function renderRequests(reqs) {
        const tbody = document.getElementById('reqTableBody');
        const overviewTriage = document.getElementById('overviewTriage');
        if (!tbody || !overviewTriage) return;
        tbody.innerHTML = '';
        overviewTriage.innerHTML = '';

        if (!reqs || !reqs.length) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--text-muted)">No active patient requests found.</td></tr>';
            overviewTriage.innerHTML = '<p style="padding:20px;text-align:center;color:var(--text-muted)">All clear. No critical requests.</p>';
            return;
        }

        reqs.forEach(req => {
            const row = document.createElement('tr');
            row.innerHTML = `<td><strong>${req.patient_name}</strong></td><td><span class="bt-pill">${req.blood_type}</span> (${req.units})</td><td><span class="urgency-tag ${req.urgency}">${req.urgency}</span></td><td><span class="status-badge ${req.status}">${req.status}</span></td><td>${req.status === 'Pending' ? `<button class="btn-sm-primary" onclick="updateRequestStatus(${req.id}, 'Fulfilled')">Fulfill</button>` : '—'}</td>`;
            tbody.appendChild(row);

            if(req.urgency === 'critical' && req.status === 'Pending') {
                const item = document.createElement('div');
                item.className = 'mini-item critical';
                item.innerHTML = `<div class="mi-icon">🚨</div><div class="mi-content"><strong>${req.patient_name} — ${req.blood_type}</strong><span>${req.units} units needed</span></div><button class="mi-btn" onclick="updateRequestStatus(${req.id}, 'Fulfilled')">✓</button>`;
                overviewTriage.appendChild(item);
            }
        });
    }

    function renderDonors(data) {
        const tbody = document.getElementById('donorTableBody');
        if(!tbody) return;
        tbody.innerHTML = '';
        const all = [...(data.linkedDonors || []), ...(data.cityDonors || [])];
        const unique = all.filter((v, i, a) => a.findIndex(t => t.id === v.id) === i);

        if(!unique.length) {
            tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">No donors found.</td></tr>';
            return;
        }

        unique.forEach(d => {
            const row = document.createElement('tr');
            row.innerHTML = `<td><strong>${d.name}</strong></td><td><span class="bt-pill">${d.blood_type}</span></td><td><span class="status-badge ${d.is_eligible ? 'confirmed' : 'cancelled'}">${d.is_eligible ? 'Eligible' : 'Cooldown'}</span></td><td>${d.city}</td><td>${d.total_donations || 0}</td>`;
            tbody.appendChild(row);
        });
    }

    function renderLogs(logs) {
        const tbody = document.getElementById('logTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';
        logs.slice(0, 50).forEach(log => {
            const row = document.createElement('tr');
            row.innerHTML = `<td>${new Date(log.created_at).toLocaleString('en-IN')}</td><td><span class="action-tag">${log.action}</span></td><td><small>${log.detail}</small></td><td><div class="user-chip-mini">👤 ${log.user_name}</div></td>`;
            tbody.appendChild(row);
        });
    }

    async function handleInventoryUpdate(e) {
        e.preventDefault();
        const type = document.getElementById('invType').value;
        const units = document.getElementById('invUnits').value;
        try {
            await HospitalDashboardAPI.updateInventory({ blood_type: type, units: units });
            window.showToast(`Updated ${type} stock`, 'success');
            await refreshAllData();
            updateSidebarBadges();
        } catch(err) { window.showToast(err.message, 'error'); }
    }

    window.updateApptStatus = async (id, status) => {
        try {
            // Optimistic UI updates
            const btn = document.querySelector(`button[onclick="updateApptStatus(${id}, '${status}')"]`);
            if (btn) {
               const row = btn.closest('tr');
               if (row) {
                  row.querySelectorAll('td')[3].innerHTML = `<span class="status-badge ${status}">${status}</span>`;
                  row.querySelectorAll('td')[4].innerHTML = '—';
               }
            }
            await HospitalDashboardAPI.updateAppointmentStatus(id, status);
            window.showToast(`Updated!`, 'success');
            await refreshAllData();
            updateSidebarBadges();
        } catch (err) { window.showToast(err.message, 'error'); }
    };

    window.updateRequestStatus = async (id, status) => {
        try {
            // Optimistic UI updates
            const btn = document.querySelector(`button[onclick="updateRequestStatus(${id}, '${status}')"]`);
            if (btn) {
               const row = btn.closest('tr');
               if (row) {
                  row.querySelectorAll('td')[3].innerHTML = `<span class="status-badge ${status}">${status}</span>`;
                  if (status === 'Approved') {
                      row.querySelectorAll('td')[4].innerHTML = `<button class="btn-sm-primary" onclick="updateRequestStatus(${id}, 'Fulfilled')">Fulfill</button>`;
                  } else {
                      row.querySelectorAll('td')[4].innerHTML = '—';
                  }
               }
            }
            await HospitalDashboardAPI.updateRequestStatus(id, status);
            window.showToast(`Success`, 'success');
            await refreshAllData();
            updateSidebarBadges();
        } catch (err) { window.showToast(err.message, 'error'); }
    };

    async function updateSidebarBadges() {
      try {
        const notifRes = await NotificationsAPI.getAll();
        const notifBadge = document.getElementById('notifBadge');
        if (notifBadge) {
          const unread = notifRes.data?.filter(n => !n.is_read).length || notifRes.unread || 0;
          notifBadge.textContent = unread;
          notifBadge.style.display = unread > 0 ? 'flex' : 'none';
        }
      } catch(e) {}
    
      try {
        if (dashboardData) {
            const pending = dashboardData.pendingRequests || 0;
            const reqBadge = document.getElementById('reqBadge');
            if (reqBadge) { reqBadge.textContent = pending; reqBadge.style.display = pending > 0 ? 'flex' : 'none'; }
        }
      } catch(e) {}
    
      try {
        if (dashboardData) {
            const todayCount = dashboardData.todayAppts || 0;
            const apptBadge = document.getElementById('apptBadge');
            if (apptBadge) { apptBadge.textContent = todayCount; apptBadge.style.display = todayCount > 0 ? 'flex' : 'none'; }
        }
      } catch(e) {}
    }

    init();
});
