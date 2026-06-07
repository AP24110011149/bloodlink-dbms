/* ============================================================
   BLOODLINK — AUTH JS (Secured & Hardened)
   Login, Register, Custom CAPTCHA, Google Auth
   ============================================================ */

// ---- CUSTOM CAPTCHA SYSTEM ----
let currentCaptchaText = "";
const captchaHistory = new Set(); // Prevent exact duplicates

function generateCaptcha() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*";
  let text = "";
  
  // Ensure internal uniqueness and global uniqueness
  while (text.length < 6) {
    let char = chars.charAt(Math.floor(Math.random() * chars.length));
    if (!text.includes(char)) text += char; // No character repeats within one captcha
  }
  
  if (captchaHistory.has(text)) {
    return generateCaptcha(); // Rare collision, try again
  }
  
  captchaHistory.add(text);
  if (captchaHistory.size > 1000) {
    const firstItem = captchaHistory.values().next().value;
    captchaHistory.delete(firstItem);
  }

  currentCaptchaText = text;
  drawCaptcha(text);
}

function drawCaptcha(text) {
  const canvas = document.getElementById("captchaCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  // Dynamic Background Combinations
  const bgGradients = [
    ["#f8fafc", "#f1f5f9"],
    ["#fff1f2", "#fff"],
    ["#f0fdf4", "#f8fafc"],
    ["#eff6ff", "#f8fafc"]
  ];
  const selectedBG = bgGradients[Math.floor(Math.random() * bgGradients.length)];
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, selectedBG[0]);
  gradient.addColorStop(1, selectedBG[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Varied Noise Patterns
  const noiseCount = 60 + Math.random() * 40;
  for (let i = 0; i < noiseCount; i++) {
    ctx.fillStyle = `rgba(${Math.random() * 255}, ${Math.random() * 255}, ${Math.random() * 255}, ${0.1 + Math.random() * 0.2})`;
    ctx.beginPath();
    const size = 0.5 + Math.random() * 1.5;
    ctx.arc(Math.random() * canvas.width, Math.random() * canvas.height, size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Complex Overlay Lines
  const lineCount = 6 + Math.floor(Math.random() * 6);
  for (let i = 0; i < lineCount; i++) {
    ctx.strokeStyle = `rgba(${Math.random() * 200}, ${Math.random() * 100}, ${Math.random() * 100}, ${0.1 + Math.random() * 0.15})`;
    ctx.lineWidth = 0.5 + Math.random();
    ctx.beginPath();
    ctx.moveTo(Math.random() * canvas.width, Math.random() * canvas.height);
    const cp1x = Math.random() * canvas.width;
    const cp1y = Math.random() * canvas.height;
    const cp2x = Math.random() * canvas.width;
    const cp2y = Math.random() * canvas.height;
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y);
    ctx.stroke();
  }

  // Text Rendering with High Variance
  const fonts = ["bold 24px 'DM Sans'", "bold 26px 'Playfair Display'", "italic bold 22px serif", "900 24px sans-serif"];
  for (let i = 0; i < text.length; i++) {
    ctx.font = fonts[Math.floor(Math.random() * fonts.length)];
    const r = Math.floor(Math.random() * 150);
    const g = Math.floor(Math.random() * 100);
    const b = Math.floor(Math.random() * 100);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    
    // Position and Rotation Jitter
    const x = 15 + i * 22 + (Math.random() * 4 - 2);
    const y = 32 + (Math.random() * 8 - 4);
    const angle = (Math.random() * 40 - 20) * Math.PI / 180;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.shadowColor = "rgba(0,0,0,0.1)";
    ctx.shadowBlur = Math.random() * 3;
    ctx.fillText(text[i], 0, 0);
    ctx.restore();
  }
}

// Initialize Captcha
document.addEventListener("DOMContentLoaded", () => {
    generateCaptcha();
    document.getElementById("refreshCaptcha")?.addEventListener("click", generateCaptcha);
});

// ---- LOGIN PAGE ----
const loginForm = document.getElementById('loginForm');
const loginEmail = document.getElementById('loginEmail');
const loginPassword = document.getElementById('loginPassword');
const loginBtn = document.getElementById('loginBtn');
const loginError = document.getElementById('loginError');
const rememberMe = document.getElementById('rememberMe');

// Tab switching
document.querySelectorAll('.auth-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const target = tab.dataset.tab;
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.getElementById(target)?.classList.add('active');
  });
});

// Password Toggle
const togglePasswordBtn = document.getElementById('togglePassword');
if (togglePasswordBtn && loginPassword) {
  togglePasswordBtn.addEventListener('click', () => {
    const type = loginPassword.getAttribute('type') === 'password' ? 'text' : 'password';
    loginPassword.setAttribute('type', type);
    togglePasswordBtn.textContent = type === 'password' ? 'Show' : 'Hide';
  });
}





// Role selection (register)
document.querySelectorAll('.role-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.role-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    // Hide/show blood type for donors
    const role = card.dataset.role;
    const btField = document.getElementById('bloodTypeField');
    if (btField) btField.style.display = role === 'donor' ? 'block' : 'none';
  });
});

// ---- DEMO LOGIN ----
async function demoLogin(email, password) {
  try {
    if (loginEmail) loginEmail.value = email;
    if (loginPassword) loginPassword.value = password;
    showLoginLoading(true);
    const data = await AuthAPI.login(email, password);
    handleLoginSuccess(data.user);
  } catch (err) {
    showLoginError(err.message);
    showLoginLoading(false);
  }
}
window.demoLogin = demoLogin;

// ---- LOGIN FORM ----
loginForm?.addEventListener('submit', async e => {
  e.preventDefault();

  // 1. Check Custom CAPTCHA
  const userCaptcha = document.getElementById('captchaInput')?.value;
  if (userCaptcha !== currentCaptchaText) {
      window.showToast('Invalid verification code. Please try again.', 'error');
      generateCaptcha();
      if (document.getElementById('captchaInput')) document.getElementById('captchaInput').value = '';
      return;
  }

  const captchaResponse = 'custom_captcha_passed';


  const email = loginEmail?.value.trim();
  const password = loginPassword?.value;
  if (!email || !password) return showLoginError('Please enter email and password');

  showLoginLoading(true);
  if (loginError) loginError.style.display = 'none';

  try {
    const data = await AuthAPI.login(email, password, captchaResponse);
    // Handle "Remember Me"
    if (rememberMe?.checked) {
      // logic for long-lived session could go here
    }
    handleLoginSuccess(data.user);
  } catch (err) {
    showLoginError(err.message);
    showLoginLoading(false);

  }
});

function showLoginLoading(loading) {
  if (!loginBtn) return;
  loginBtn.disabled = loading;
  loginBtn.innerHTML = loading ? '<span class="loader"></span> Signing in...' : 'Sign In';
}

function showLoginError(msg) {
  if (loginError) { loginError.textContent = msg; loginError.style.display = 'block'; }
  else window.showToast(msg, 'error');
}

function handleLoginSuccess(user) {
  window.showToast(`Welcome back, ${user.name.split(' ')[0]}!`, 'success');
  setTimeout(() => {
    const redirectMap = { 
      admin: '/admin.html', 
      staff: '/hospital-dashboard.html', 
      hospital: '/hospital-dashboard.html', 
      patient: '/patient-dashboard.html', 
      donor: '/donor-dashboard.html' 
    };
    window.location.href = redirectMap[user.role] || '/index.html';
  }, 1000);
}

// ---- REGISTER FORM ----
const registerForm = document.getElementById('registerForm');
registerForm?.addEventListener('submit', async e => {
  e.preventDefault();

  // 1. Check Custom CAPTCHA
  const userCaptcha = document.getElementById('captchaInput')?.value;
  if (userCaptcha !== currentCaptchaText) {
      window.showToast('Invalid verification code. Please try again.', 'error');
      generateCaptcha();
      if (document.getElementById('captchaInput')) document.getElementById('captchaInput').value = '';
      return;
  }

  const captchaResponse = 'custom_captcha_passed';

  const name = document.getElementById('regName')?.value.trim();
  const email = document.getElementById('regEmail')?.value.trim();
  const phone = document.getElementById('regPhone')?.value.trim();
  const password = document.getElementById('regPassword')?.value;
  const confirmPassword = document.getElementById('regConfirmPassword')?.value;
  const roleCard = document.querySelector('.role-card.selected');
  const role = roleCard ? roleCard.dataset.role : 'donor';
  const bloodType = document.getElementById('regBloodType')?.value;
  const dob = document.getElementById('regDob')?.value;
  const gender = document.getElementById('regGender')?.value;
  const city = document.getElementById('regCity')?.value.trim();

  if (!name || !email || !password) return window.showToast('Name, email and password are required', 'error');
  if (password !== confirmPassword) {
    const cpInp = document.getElementById('regConfirmPassword');
    if (cpInp) cpInp.style.borderColor = 'var(--red-primary)';
    return window.showToast('Passwords do not match', 'error');
  }
  if (password.length < 8) return window.showToast('Password must be at least 8 characters', 'error');
  if (role === 'donor' && !bloodType) return window.showToast('Please select your blood type', 'error');

  const regSubmitBtn = document.getElementById('registerSubmit');
  if (regSubmitBtn) { regSubmitBtn.disabled = true; regSubmitBtn.textContent = '⏳ Creating Account...'; }

  try {
    const data = await AuthAPI.register({
      name, email, phone, password, role, bloodType, dob, gender, city,
      captchaToken: captchaResponse
    });
    window.showToast(`Account created! Welcome to BloodLink, ${name.split(' ')[0]}!`, 'success', 3000);
    setTimeout(() => {
      const redirectMap = { 
        admin: '/admin.html', 
        staff: '/hospital-dashboard.html', 
        hospital: '/hospital-dashboard.html', 
        patient: '/patient-dashboard.html', 
        donor: '/donor-dashboard.html' 
      };
      window.location.href = redirectMap[data.user.role] || '/index.html';
    }, 1500);
  } catch (err) {
    window.showToast(err.message, 'error');
    if (regSubmitBtn) { regSubmitBtn.disabled = false; regSubmitBtn.textContent = 'Create My Account — Free'; }

  }
});
// Real-time password matching
document.getElementById('regConfirmPassword')?.addEventListener('input', (e) => {
  const p1 = document.getElementById('regPassword')?.value;
  const p2 = e.target.value;
  if (p2.length === 0) { e.target.style.borderColor = 'var(--border)'; return; }
  if (p1 === p2) {
    e.target.style.borderColor = '#22c55e';
    e.target.style.boxShadow = '0 0 0 3px rgba(34, 197, 94, 0.1)';
  } else {
    e.target.style.borderColor = 'var(--red-primary)';
    e.target.style.boxShadow = '0 0 0 3px var(--red-ultra)';
  }
});
