/**
 * AttendFlow - Authentication Service & Login Page Controller
 */
(function(window) {
  'use strict';
  
  const SESSION_KEY = window.AppConfig.STORAGE_PREFIX + 'session';
  const REMEMBER_KEY = window.AppConfig.STORAGE_PREFIX + 'remember';
  
  const Auth = {
    getSession() {
      try {
        const localRaw = localStorage.getItem(SESSION_KEY);
        const sessRaw = sessionStorage.getItem(SESSION_KEY);
        const raw = localRaw || sessRaw;
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    
    isAuthenticated() {
      return Boolean(this.getSession());
    },
    
    login(email, password, rememberMe = false, expectedRole = null) {
      // SUPABASE READY: Replace with supabase.auth.signInWithPassword({ email, password })
      const users = window.DB.users.getAll();
      const normalizedEmail = (email || '').trim().toLowerCase();
      const user = users.find((u) => u.email.toLowerCase() === normalizedEmail);
      
      if (!user) {
        return { ok: false, message: 'No account found with that email address.' };
      }
      if (user.status && user.status !== 'active') {
        return { ok: false, message: 'This account has been deactivated. Contact Admin.' };
      }
      if (user.password !== password) {
        return { ok: false, message: 'Incorrect password. Please try again.' };
      }
      if (expectedRole && user.role !== expectedRole) {
        return {
          ok: false,
          message: `This account is registered as "${user.role.toUpperCase()}". Switch role tab to sign in.`,
        };
      }
      
      const sessionPayload = {
        userId: user.id,
        teacherId: user.teacherId || null,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        loggedInAt: new Date().toISOString(),
      };
      
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      
      if (rememberMe) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(sessionPayload));
        localStorage.setItem(REMEMBER_KEY, JSON.stringify({ email: user.email, role: user.role }));
      } else {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionPayload));
        localStorage.removeItem(REMEMBER_KEY);
      }
      
      return { ok: true, user: sessionPayload };
    },
    
    logout() {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      window.AppConfig.navigateTo('login.html');
    },
    
    requireAuth(allowedRoles = ['admin', 'teacher']) {
      const session = this.getSession();
      if (!session) {
        window.AppConfig.navigateTo('login.html');
        return null;
      }
      if (allowedRoles && !allowedRoles.includes(session.role)) {
        window.Notify?.error('Access Denied', 'You do not have permission to view this page.');
        setTimeout(() => window.AppConfig.navigateTo('dashboard.html'), 700);
        return null;
      }
      return session;
    },
    
    updateSessionUser(updates) {
      const current = this.getSession();
      if (!current) return null;
      const updated = { ...current, ...updates };
      if (localStorage.getItem(SESSION_KEY)) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(updated));
      } else {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(updated));
      }
      return updated;
    },
  };
  
  window.Auth = Auth;
  
  document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('loginForm');
    if (!loginForm) return;
    
    if (Auth.isAuthenticated()) {
      window.AppConfig.navigateTo('dashboard.html');
      return;
    }
    
    window.AppAnim?.animateEntrance('.auth-card');
    
    const roleButtons = document.querySelectorAll('.role-switch__btn');
    const emailInput = document.getElementById('loginEmail');
    const passwordInput = document.getElementById('loginPassword');
    const rememberCheck = document.getElementById('rememberMe');
    const togglePassBtn = document.getElementById('togglePasswordBtn');
    const emailError = document.getElementById('emailError');
    const passwordError = document.getElementById('passwordError');
    const demoAdminBtn = document.getElementById('demoAdminBtn');
    const demoTeacherBtn = document.getElementById('demoTeacherBtn');
    
    let selectedRole = 'teacher';
    
    function setRoleTab(role) {
      selectedRole = role;
      roleButtons.forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.role === role);
      });
    }
    
    try {
      const remembered = JSON.parse(localStorage.getItem(REMEMBER_KEY) || 'null');
      if (remembered) {
        emailInput.value = remembered.email || '';
        if (remembered.role) setRoleTab(remembered.role);
        rememberCheck.checked = true;
      }
    } catch (_) {}
    
    roleButtons.forEach((btn) => {
      btn.addEventListener('click', () => setRoleTab(btn.dataset.role));
    });
    
    togglePassBtn.addEventListener('click', () => {
      const isPassword = passwordInput.type === 'password';
      passwordInput.type = isPassword ? 'text' : 'password';
      togglePassBtn.innerHTML = isPassword ?
        '<i class="ph ph-eye-slash"></i>' :
        '<i class="ph ph-eye"></i>';
    });
    
    demoAdminBtn?.addEventListener('click', () => {
      setRoleTab('admin');
      emailInput.value = 'admin@attendflow.edu';
      passwordInput.value = 'Admin@123';
      clearErrors();
      window.Notify.info('Admin Demo Loaded', 'Tap Sign In to enter as Administrator.');
    });
    
    demoTeacherBtn?.addEventListener('click', () => {
      setRoleTab('teacher');
      emailInput.value = 'elena.reyes@attendflow.edu';
      passwordInput.value = 'Teacher@123';
      clearErrors();
      window.Notify.info('Teacher Demo Loaded', 'Tap Sign In to start Swipe Attendance.');
    });
    
    function clearErrors() {
      emailError.textContent = '';
      passwordError.textContent = '';
      emailInput.classList.remove('is-invalid');
      passwordInput.classList.remove('is-invalid');
    }
    
    emailInput.addEventListener('input', clearErrors);
    passwordInput.addEventListener('input', clearErrors);
    
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      clearErrors();
      
      const email = emailInput.value.trim();
      const password = passwordInput.value;
      let valid = true;
      
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        emailError.textContent = 'Please enter a valid school email address.';
        emailInput.classList.add('is-invalid');
        valid = false;
      }
      
      if (!password || password.length < 6) {
        passwordError.textContent = 'Password must be at least 6 characters.';
        passwordInput.classList.add('is-invalid');
        valid = false;
      }
      
      if (!valid) return;
      
      const result = Auth.login(email, password, rememberCheck.checked, selectedRole);
      
      if (!result.ok) {
        window.Notify.error('Sign In Failed', result.message);
        passwordInput.classList.add('is-invalid');
        return;
      }
      
      window.AppAnim.showLoader(`Welcome back, ${result.user.name.split(' ')[0]}...`);
      window.Notify.success('Signed In', `Logged in as ${result.user.role.toUpperCase()}`);
      
      setTimeout(() => {
        window.AppConfig.navigateTo('dashboard.html');
      }, 650);
    });
  });
})(window);// auth.js — add application logic here.
