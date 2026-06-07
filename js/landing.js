/* ============================================
   BLOODLINK — LANDING PAGE JS
   ============================================ */

'use strict';

// ---- PARTICLE CANVAS ----
(function() {
  const canvas = document.getElementById('particleCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let particles = [];
  let W, H;

  function resize() {
    W = canvas.width = canvas.offsetWidth;
    H = canvas.height = canvas.offsetHeight;
  }

  class Particle {
    constructor() { this.reset(); }
    reset() {
      this.x = Math.random() * W;
      this.y = Math.random() * H;
      this.size = Math.random() * 3 + 1;
      this.speedX = (Math.random() - 0.5) * 0.5;
      this.speedY = (Math.random() - 0.5) * 0.5 - 0.3;
      this.opacity = Math.random() * 0.5 + 0.1;
      this.color = Math.random() > 0.5 ? '#C02020' : '#E03030';
    }
    update() {
      this.x += this.speedX;
      this.y += this.speedY;
      if (this.y < 0 || this.x < 0 || this.x > W) this.reset();
    }
    draw() {
      ctx.save();
      ctx.globalAlpha = this.opacity;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function init() {
    resize();
    particles = Array.from({ length: 40 }, () => new Particle());
    animate();
  }

  function animate() {
    ctx.clearRect(0, 0, W, H);
    particles.forEach(p => { p.update(); p.draw(); });
    // connections (Optimized: limit checks)
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        if (Math.abs(dx) > 100) continue; 
        const dy = particles[i].y - particles[j].y;
        if (Math.abs(dy) > 100) continue;
        const distSq = dx * dx + dy * dy;
        if (distSq < 10000) {
          const dist = Math.sqrt(distSq);
          ctx.save();
          ctx.globalAlpha = 0.05 * (1 - dist / 100);
          ctx.strokeStyle = '#C02020';
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    requestAnimationFrame(animate);
  }

  window.addEventListener('resize', resize);
  init();
})();

// ---- HERO STAT COUNTERS (Dynamic) ----
(async function() {
  const statsSection = document.querySelector('.hero-stats');
  if (!statsSection) return;

  try {
    const res = await fetch('/api/public-stats');
    const { data } = await res.json();
    
    // Correct Selectors for index.html
    const donorEl = document.querySelector('#statDonors .stat-number');
    const unitsEl = document.querySelector('#statUnits .stat-number');
    const savedEl = document.querySelector('#statLives .stat-number');
    const hospEl = document.querySelector('#statHospitals .stat-number');

    if (donorEl) donorEl.dataset.target = data.totalDonors;
    if (unitsEl) unitsEl.dataset.target = data.totalDonations; // Showing total units donated
    if (savedEl) savedEl.dataset.target = data.livesSaved;
    if (hospEl) hospEl.dataset.target = data.totalHospitals;
  } catch (e) {
    console.error('Failed to fetch public stats', e);
  }

  // Handle Login State UI
  const user = JSON.parse(localStorage.getItem('bl_user') || '{}');
  const token = localStorage.getItem('bl_token');
  if (token && user.role) {
    const navActions = document.querySelector('.nav-actions');
    const heroCtas = document.querySelector('.hero-cta');
    const dashMap = { donor: 'donor-dashboard.html', patient: 'patient-dashboard.html', staff: 'hospital-dashboard.html', admin: 'hospital-dashboard.html', hospital: 'hospital-dashboard.html' };
    const dashUrl = dashMap[user.role] || 'donor-dashboard.html';

    if (navActions) navActions.innerHTML = `<a href="${dashUrl}" class="btn-primary-sm">My Dashboard</a>`;
    if (heroCtas) {
      const regBtn = heroCtas.querySelector('#heroRegisterBtn');
      if (regBtn) {
        regBtn.href = dashUrl;
        regBtn.innerHTML = `<span>Go to Dashboard</span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>`;
      }
    }
  }

  let started = false;
  const obs = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !started) {
      started = true;
      document.querySelectorAll('.stat-number').forEach(el => {
        const target = parseInt(el.dataset.target, 10);
        if (!isNaN(target)) window.animateCounter(el, target, 2000);
      });
    }
  }, { threshold: 0.5 });
  obs.observe(statsSection);
  
  // Also trigger impact counters on scroll
  window.observeCounters();
})();

// ---- LIVE INVENTORY PREVIEW ----
(async function() {
  const container = document.getElementById('inventoryGrid');
  if (!container) return;

  try {
    const res = await fetch('/api/inventory');
    const { data } = await res.json();
    
    const chipMap = { 'O+': 'chip-Opos', 'O-': 'chip-Oneg', 'A+': 'chip-Apos', 'A-': 'chip-Aneg', 'B+': 'chip-Bpos', 'B-': 'chip-Bneg', 'AB+': 'chip-ABpos', 'AB-': 'chip-ABneg' };

    Object.entries(data).forEach(([type, info]) => {
      const chipId = chipMap[type];
      const chip = document.getElementById(chipId);
      if (chip) {
        chip.className = `blood-type-chip ${info.status}`;
        chip.querySelector('.bt-units').textContent = `${info.units.toLocaleString()} units`;
        chip.querySelector('.bt-status').textContent = info.status.charAt(0).toUpperCase() + info.status.slice(1);
      }
    });

  } catch (e) {
    console.error('Failed to fetch inventory', e);
  }

  // ---- LIVE TICKER SYNC ----
  try {
    const tickerRes = await fetch('/api/urgent-requests');
    const tickerData = await tickerRes.json();
    const tickerTrack = document.getElementById('tickerContent');
    if (tickerTrack && tickerData.data && tickerData.data.length) {
      tickerTrack.innerHTML = tickerData.data.map(r => `
        <span class="ticker-item">🏥 ${r.hospital_name} — ${r.blood_type} Needed — ${r.units} Units — ${r.urgency.toUpperCase()}</span>
      `).join('<span class="ticker-sep">•</span>');
    }
  } catch (e) { console.error('Ticker sync failed', e); }
})();

// ---- FEATURE TABS ----
(function() {
  const tabs = document.querySelectorAll('.feature-tab');
  const panels = document.querySelectorAll('.feature-panel');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      tabs.forEach(t => t.classList.remove('active'));
      panels.forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('panel' + target.charAt(0).toUpperCase() + target.slice(1))?.classList.add('active');
    });
  });
})();

// ---- TESTIMONIALS SLIDER ----
(function() {
  const cards = document.querySelectorAll('.testimonial-card');
  const dots = document.querySelectorAll('.t-dot');
  if (!cards.length) return;
  let current = 0;
  let interval;

  function goTo(idx) {
    cards[current].classList.remove('active');
    dots[current]?.classList.remove('active');
    current = (idx + cards.length) % cards.length;
    cards[current].classList.add('active');
    dots[current]?.classList.add('active');
  }

  function startAuto() {
    interval = setInterval(() => goTo(current + 1), 5000);
  }

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      clearInterval(interval);
      goTo(i);
      startAuto();
    });
  });

  startAuto();
})();

// ---- NEWSLETTER SUBSCRIBE ----
(function() {
  const btn = document.getElementById('newsletterBtn');
  const input = document.getElementById('newsletterEmail');
  if (!btn || !input) return;
  btn.addEventListener('click', () => {
    const email = input.value.trim();
    if (!email || !email.includes('@')) {
      window.showToast('Please enter a valid email address', 'error');
      return;
    }
    window.showToast('Subscribed! You\'ll receive urgent blood alerts.', 'success');
    input.value = '';
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') btn.click(); });
})();

// ---- SCROLL ANIMATIONS ----
(function() {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.step-card, .oswap-card, .impact-stat-card').forEach(el => {
    observer.observe(el);
  });
})();
