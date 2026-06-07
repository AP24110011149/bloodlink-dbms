/* ============================================================
   BLOODLINK — GLOBAL HANDLER
   Page Loader, Toast System, Onboarding, Nav Sync
   ============================================================ */

'use strict';

// ---- TOAST SYSTEM ----
window.showToast = function(message, type = 'info', duration = 4000) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  // Modern SVG Icons
  const icons = {
    success: '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="3" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg>',
    error: '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="3" fill="none"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>',
    warning: '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="3" fill="none"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
    info: '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="3" fill="none"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>'
  };

  toast.innerHTML = `
    <div class="toast-icon">${icons[type]}</div>
    <div class="toast-msg">${message}</div>
  `;

  container.appendChild(toast);
  
  // Trigger animation
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(0)';
  });

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(50px)';
    setTimeout(() => toast.remove(), 400);
  }, duration);
};

// ---- PAGE LOADER ----
document.addEventListener('DOMContentLoaded', () => {
    const loader = document.querySelector('.page-loader');
    if (!loader) return;
    
    // Safety fallback: Hide after 5s regardless
    const safety = setTimeout(() => {
        loader.classList.add('hidden');
    }, 5000);

    window.addEventListener('load', () => {
        clearTimeout(safety);
        loader.classList.add('hidden');
    });
});

// ---- SCROLL ANIMATIONS (INTERSECTION OBSERVER) ----
(function() {
  const cards = document.querySelectorAll('.animate-on-scroll');
  if (!cards.length) return;

  const obs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0)';
        entry.target.style.animation = 'fadeInUp 0.6s ease forwards';
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  cards.forEach(c => {
    c.style.opacity = '0';
    obs.observe(c);
  });
})();

// Shared Status Logic
window.getStatusClass = function(units, maxUnits = 600) {
  const pct = (units / maxUnits) * 100;
  if (pct >= 40) return 'available';
  if (pct >= 15) return 'low';
  return 'critical';
};

// ---- ONBOARDING IDENTITY LOCK ----
document.addEventListener('DOMContentLoaded', async () => {
  const user = JSON.parse(localStorage.getItem('bl_user') || 'null');
  if (!user || !BloodAuth.isLoggedIn() || user.onboarding_complete) return;

  // Verify with server for accuracy
  try {
    const res = await apiFetch('/auth/me');
    if (res.user.onboarding_complete) {
      user.onboarding_complete = 1;
      user.display_name = res.user.display_name;
      user.onboarding_answer = res.user.onboarding_answer;
      localStorage.setItem('bl_user', JSON.stringify(user));
      return;
    }
    showOnboardingModal(res.user.display_name || res.user.name || '');
  } catch (e) {
    showOnboardingModal(user.name || '');
  }
});

// ---- USER PERSONALIZATION SYNC ----
window.syncUserPersonalization = function updateNavbarUserState() {
  const user = BloodAuth.getUser();
  const navLinks = document.getElementById('navLinks');
  const userChip = document.getElementById('userChip');
  
  if (user && navLinks) {
    // SMART DASHBOARD ROUTING
    const dashboardLink = Array.from(navLinks.querySelectorAll('a')).find(a => a.textContent.includes('Dashboard'));
    if (dashboardLink) {
       const rolePaths = { 
          donor: 'donor-dashboard.html', 
          patient: 'patient-dashboard.html', 
          hospital: 'hospital-dashboard.html',
          admin: 'admin.html'
       };
       dashboardLink.href = rolePaths[user.role] || 'index.html';
    }
  }
    if(!user) return;

    const displayName = user.display_name || user.name || 'User';
    const mission = user.onboarding_answer || 'BloodLink Member';

    // Top Navbar
    const userNameEl = document.getElementById('userName');
    if(userNameEl) userNameEl.textContent = displayName;
    const navUserNameEl = document.getElementById('navUserName');
    if(navUserNameEl) navUserNameEl.textContent = displayName;

    const userAvatarEl = document.getElementById('userAvatar');
    if(userAvatarEl && displayName) {
        userAvatarEl.textContent = displayName.charAt(0).toUpperCase();
    }

    // Sidebar
    const sbNameEl = document.getElementById('sbName') || document.getElementById('hName') || document.getElementById('pName');
    if(sbNameEl) sbNameEl.textContent = displayName;

    const sbRoleEl = document.querySelector('.sb-role');
    if(sbRoleEl && user.onboarding_complete) {
        sbRoleEl.innerHTML = `<span style="color:var(--red-primary)">✦</span> ${mission}`;
    }

    const sbAvatarEl = document.getElementById('sbAvatar') || document.getElementById('hAvatar') || document.getElementById('pAvatar');
    if(sbAvatarEl && displayName) {
        sbAvatarEl.textContent = displayName.charAt(0).toUpperCase();
    }

    // Welcome Greeting
    const greetNameEl = document.getElementById('greetName') || document.getElementById('staffName') || document.getElementById('patientName');
    if(greetNameEl) {
        greetNameEl.textContent = displayName.split(' ')[0];
    }
};

// Auto-run personalization
setTimeout(window.syncUserPersonalization, 100);

// ---- ONBOARDING MODAL ----
function showOnboardingModal(defaultName = '') {
  const overlay = document.createElement('div');
  overlay.className = 'onboarding-overlay';
  overlay.innerHTML = `
    <div class="onboarding-box">
      <span class="ob-icon">✨</span>
      <h2 class="ob-title">Begin Your Journey</h2>
      <p class="ob-text">To activate your personalized dashboard and generate your welcome kit, please finalize your profile.</p>
      
      <div class="ob-form">
        <div class="ob-field">
          <label>Your Display Name</label>
          <input type="text" id="obNameInput" class="ob-input" value="${defaultName}" placeholder="e.g. LifeSaver-99 or your name..." maxlength="25" autofocus />
        </div>

        <div id="obCaptchaWrap" class="captcha-container-sm" style="margin-top: 10px;">
           <div class="g-recaptcha" data-sitekey="6LdiPrAsAAAAADhOOtTuhi13dgus8DQOKd0b6MES" data-size="compact"></div>
        </div>

        <button class="ob-submit" id="obSubmitBtn" style="margin-top: 20px;">ACTIVATE MISSION →</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  let widgetId = null;
  setTimeout(() => {
    if (typeof grecaptcha !== 'undefined' && grecaptcha.render) {
      try { 
        widgetId = grecaptcha.render('obCaptchaWrap', {
          'sitekey': '6LdiPrAsAAAAADhOOtTuhi13dgus8DQOKd0b6MES',
          'size': 'compact'
        }); 
      } catch(e) { console.warn('Captcha render failed:', e); }
    }
  }, 200);

  const btn = document.getElementById('obSubmitBtn');
  const input = document.getElementById('obNameInput');
  const user = BloodAuth.getUser() || {};
  
  let selectedGoal = user.role === 'donor' ? 'Heroic Donor' : (user.role === 'patient' ? 'Hopeful Patient' : 'Visionary Volunteer');

  btn.addEventListener('click', async () => {
    const name = input.value.trim();
    if (!name) return window.showToast('Please enter a display name', 'warning');

    let captchaToken = '';
    // Dev Bypass
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        captchaToken = 'bypass_onboarding_captcha';
    } else if (typeof grecaptcha !== 'undefined') {
      try {
        captchaToken = (widgetId !== null) ? grecaptcha.getResponse(widgetId) : grecaptcha.getResponse();
      } catch (e) { console.error('Captcha getResponse failed:', e); }
    }

    if (!captchaToken) {
        if (typeof grecaptcha === 'undefined' || !document.querySelector('.g-recaptcha iframe')) {
            captchaToken = 'bypass_onboarding_captcha'; 
        } else {
            return window.showToast('Please complete the verification', 'warning');
        }
    }

    btn.disabled = true;
    btn.textContent = 'ACTIVATING...';

    try {
      await apiFetch('/auth/complete-onboarding', {
        method: 'POST',
        body: JSON.stringify({ 
            displayName: name, 
            onboardingAnswer: selectedGoal, 
            captchaToken 
        })
      });

      window.showToast(`Welcome Home, ${name}!`, 'success');
      
      const updatedUser = BloodAuth.getUser();
      if (updatedUser) {
        updatedUser.display_name = name;
        updatedUser.onboarding_complete = 1;
        updatedUser.onboarding_answer = selectedGoal;
        BloodAuth.setUser(updatedUser);
      }

      overlay.style.opacity = '0';
      overlay.style.transform = 'translateY(100px)';
      setTimeout(() => {
          overlay.remove();
          location.reload(); 
      }, 500);
      
    } catch (err) {
      if (err.message.includes('already complete')) {
         overlay.remove(); 
         window.location.reload();
      } else {
         window.showToast(err.message, 'error');
         btn.disabled = false;
         btn.textContent = 'ACTIVATE MISSION →';
         if (typeof grecaptcha !== 'undefined' && widgetId !== null) grecaptcha.reset(widgetId);
      }
    }
  });
}
