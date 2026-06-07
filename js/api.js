/* ============================================================
   BLOODLINK — FRONTEND API CLIENT
   All fetch() calls to the backend REST API
   Token management, error handling
   ============================================================ */

'use strict';

const API_BASE = window.location.origin + '/api';

/* ---- TOKEN MANAGEMENT ---- */
const BloodAuth = {
  getToken: () => localStorage.getItem('bl_token'),
  setToken: (token) => localStorage.setItem('bl_token', token),
  removeToken: () => { localStorage.removeItem('bl_token'); localStorage.removeItem('bl_user'); },
  getUser: () => JSON.parse(localStorage.getItem('bl_user') || 'null'),
  setUser: (user) => localStorage.setItem('bl_user', JSON.stringify(user)),
  isLoggedIn: () => !!localStorage.getItem('bl_token'),
  logout: () => {
    console.log('BloodAuth: Initiating Total Wipe...');
    window.isRedirecting = true;
    localStorage.clear();
    sessionStorage.clear();
    // Wipe cookies that might interfere with OAuth
    document.cookie.split(";").forEach(function(c) { 
      document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/"); 
    });
    window.showToast('Signed out successfully', 'success');
    setTimeout(() => window.location.replace('/index.html'), 500);
  }
};

/* ---- BASE FETCH WRAPPER ---- */
async function apiFetch(endpoint, options = {}) {
  const token = BloodAuth.getToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const res = await fetch(API_BASE + endpoint, { ...options, headers });
    const data = await res.json();

    if (res.status === 401) {
      if (!window.isRedirecting) {
          window.isRedirecting = true;
          BloodAuth.removeToken();
          window.showToast('Session expired. Please sign in again.', 'error');
          setTimeout(() => window.location.href = '/login.html', 1500);
      }
      throw new Error(data.error || 'Unauthorized');
    }

    if (!data.success) throw new Error(data.error || 'Request failed');
    return data;
  } catch (err) {
    if (err.message === 'Failed to fetch') {
      if (!window.isRedirecting) {
        window.showToast('Cannot connect to server. Is the server running?', 'error', 5000);
      }
    }
    throw err;
  }
}

/* ---- AUTH API ---- */
const AuthAPI = {
  async login(email, password, captchaToken) {
    const data = await apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password, captchaToken }) });
    BloodAuth.setToken(data.token);
    BloodAuth.setUser(data.user);
    return data;
  },
  async register(payload) {
    const data = await apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
    BloodAuth.setToken(data.token);
    BloodAuth.setUser(data.user);
    return data;
  },
  async me() {
    const data = await apiFetch('/auth/me');
    BloodAuth.setUser(data.user);
    return data;
  },
  async changePassword(currentPassword, newPassword) {
    return apiFetch('/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) });
  },
  async updateProfile(payload) {
    return apiFetch('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) });
  }
};

/* ---- HOSPITALS API ---- */
const HospitalsAPI = {
  async getAll(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return apiFetch(`/hospitals${qs ? '?' + qs : ''}`);
  },
  async getOne(id) { return apiFetch(`/hospitals/${id}`); },
  async updateInventory(hospitalId, bloodType, units) {
    return apiFetch(`/hospitals/${hospitalId}/inventory`, { method: 'PUT', body: JSON.stringify({ blood_type: bloodType, units }) });
  }
};

/* ---- DONORS API ---- */
const DonorsAPI = {
  async getMe() { return apiFetch('/donors/me'); },
  async updateMe(payload) { return apiFetch('/donors/me', { method: 'PUT', body: JSON.stringify(payload) }); },
  async getLeaderboard() { return apiFetch('/donors/leaderboard'); },
  async checkEligibility() { return apiFetch('/donors/eligibility'); }
};

/* ---- DONATIONS API ---- */
const DonationsAPI = {
  async getMyDonations() { return apiFetch('/donations'); },
  async recordDonation(payload) { return apiFetch('/donations', { method: 'POST', body: JSON.stringify(payload) }); }
};

/* ---- REQUESTS API ---- */
const RequestsAPI = {
  async getMyRequests(params = {}) { 
    const qs = new URLSearchParams(params).toString();
    return apiFetch(`/requests${qs ? '?' + qs : ''}`); 
  },
  async create(payload) { return apiFetch('/requests', { method: 'POST', body: JSON.stringify(payload) }); },
  async getOne(id) { return apiFetch(`/requests/${id}`); },
  async updateStatus(id, status) { return apiFetch(`/requests/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }); }
};

/* ---- APPOINTMENTS API ---- */
const AppointmentsAPI = {
  async getMyAppointments() { return apiFetch('/appointments'); },
  async create(payload) { return apiFetch('/appointments', { method: 'POST', body: JSON.stringify(payload) }); },
  async cancel(id) { return apiFetch(`/appointments/${id}`, { method: 'PUT', body: JSON.stringify({ status: 'cancelled' }) }); }
};

/* ---- NOTIFICATIONS API ---- */
const NotificationsAPI = {
  async getAll() { return apiFetch('/notifications'); },
  async markRead(id) { return apiFetch(`/notifications/${id}/read`, { method: 'PUT' }); },
  async markAllRead() { return apiFetch('/notifications/read-all', { method: 'PUT' }); }
};

/* ---- ADMIN API ---- */
const AdminAPI = {
  async getStats() { return apiFetch('/admin/stats'); },
  async getUsers(params = {}) { const qs = new URLSearchParams(params).toString(); return apiFetch(`/admin/users${qs ? '?' + qs : ''}`); },
  async toggleUser(id, isActive) { return apiFetch(`/admin/users/${id}`, { method: 'PUT', body: JSON.stringify({ is_active: isActive }) }); },
  async getAuditLogs() { return apiFetch('/admin/audit'); },
  async getInventory() { return apiFetch('/admin/inventory'); },
  async getExpiry() { return apiFetch('/admin/expiry'); }
};

/* ---- GLOBAL INVENTORY ---- */
const InventoryAPI = {
  async getGlobal() { return apiFetch('/inventory'); }
};

/* ---- HOSPITAL DASHBOARD API ---- */
const HospitalDashboardAPI = {
  async getOverview() { return apiFetch('/hospital-dashboard/overview'); },
  async getAppointments() { return apiFetch('/hospital-dashboard/appointments'); },
  async updateAppointmentStatus(id, status) { return apiFetch(`/hospital-dashboard/appointments/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }); },
  async getPatients() { return apiFetch('/hospital-dashboard/patients'); },
  async updateRequestStatus(id, status) { return apiFetch(`/hospital-dashboard/requests/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }); },
  async getDonors() { return apiFetch('/hospital-dashboard/donors'); },
  async getLogs() { return apiFetch('/hospital-dashboard/logs'); },
  async updateInventory(payload) { return apiFetch('/hospital-dashboard/inventory', { method: 'PUT', body: JSON.stringify(payload) }); }
};

/* ---- AUTH GUARD ---- */
function requireAuth(allowedRoles = []) {
  if (!BloodAuth.isLoggedIn()) {
    console.warn('Auth Guard: No token found. Redirecting to login.');
    window.location.href = '/login.html';
    return false;
  }
  const user = BloodAuth.getUser();
  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    console.warn(`Auth Guard: Role mismatch. Required ${allowedRoles}, got ${user?.role}`);
    window.showToast(`Access denied for your role: ${user?.role}`, 'error');
    setTimeout(() => window.location.href = '/', 1500);
    return false;
  }
  return true;
}

/* ---- NAVBAR USER STATE ---- */
function updateNavbarUserState() {
  const user = BloodAuth.getUser();
  const navActions = document.querySelector('.nav-actions');
  const navLinks = document.getElementById('navLinks');
  if (!navActions || !navLinks) return;

  if (user && BloodAuth.isLoggedIn()) {
    // Logged In State - Prioritize display_name from onboarding
    const finalName = user.display_name || user.name || 'User';
    const initials = finalName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    
    // REDIRECTION LOGIC: staff → hospital-dashboard, admin → admin, else → dashboard
    let dashLink = '/index.html';
    if(user.role === 'staff') dashLink = '/hospital-dashboard.html';
    else if(user.role === 'admin') dashLink = '/admin.html';
    else if(user.role === 'patient') dashLink = '/patient-dashboard.html';
    else if(user.role === 'donor') dashLink = '/donor-dashboard.html';
    
    // Update Links - Streamlined for Dashboard UX
    navLinks.innerHTML = `
      <li><a href="index.html" class="nav-link">Home</a></li>
      <li><a href="${dashLink}" class="nav-link">Dashboard</a></li>
      <li><a href="about.html" class="nav-link">About</a></li>
    `;

    // Update Actions
    navActions.innerHTML = `
      <div class="user-pill" onclick="window.location.href='${dashLink}'" style="cursor:pointer">
        <div class="user-avatar">${initials}</div>
        <span class="user-name">${finalName.split(' ')[0]}</span>
      </div>
      <button class="btn-outline-sm" id="globalLogoutBtn" style="cursor:pointer">Sign Out</button>
    `;

    // Global Logout listener handled once at the end of file

    // Async update notification badge
    NotificationsAPI.getAll().then(data => {
      if (data.unread > 0) {
          const pill = document.querySelector('.user-pill');
          if (pill) {
              const existing = pill.querySelector('.nav-notif-badge');
              if (!existing) {
                  const badge = document.createElement('div');
                  badge.className = 'nav-notif-badge';
                  badge.textContent = data.unread;
                  badge.style.cssText = 'background:var(--red-primary);color:white;font-size:0.55rem;font-weight:700;padding:2px 6px;border-radius:10px;margin-left:8px;';
                  pill.appendChild(badge);
              }
          }
      }
    }).catch(() => {});
  } else {
    // Public State (Logged Out)
    navLinks.innerHTML = `
      <li><a href="index.html" class="nav-link">Home</a></li>
      <li><a href="about.html" class="nav-link">About</a></li>
    `;
    navActions.innerHTML = `
      <a href="login.html" class="btn-outline-sm">Sign In</a>
      <a href="register.html" class="btn-primary-sm">Register</a>
    `;
  }

  // Refresh active state for all links
  const path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-link').forEach(l => {
    const href = l.getAttribute('href');
    if (href === path || href === '/' + path) l.classList.add('active');
    else l.classList.remove('active');
  });
}

// Make APIs globally available
window.BloodAuth = BloodAuth;
window.AuthAPI = AuthAPI;
window.HospitalsAPI = HospitalsAPI;
window.DonorsAPI = DonorsAPI;
window.DonationsAPI = DonationsAPI;
window.RequestsAPI = RequestsAPI;
window.AppointmentsAPI = AppointmentsAPI;
window.NotificationsAPI = NotificationsAPI;
window.AdminAPI = AdminAPI;
window.InventoryAPI = InventoryAPI;
window.HospitalDashboardAPI = HospitalDashboardAPI;
window.requireAuth = requireAuth;
window.apiFetch = apiFetch;

// Strong Global Event Delegation for Sign Out
// Unified Single Logout Listener
document.addEventListener('click', (e) => {
  const logoutBtn = e.target.closest('#globalLogoutBtn');
  if (logoutBtn) {
    e.preventDefault();
    console.log('User Action: Manual Sign Out triggered.');
    BloodAuth.logout();
  }
});

// Auto-update navbar on every page
document.addEventListener('DOMContentLoaded', updateNavbarUserState);
