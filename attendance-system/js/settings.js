/**
 * AttendFlow - Settings Module (School Info, Profile, Password, Preferences)
 */
(function(window) {
  'use strict';
  
  let currentUser = null;
  let pendingAvatar = '';
  let pendingLogo = '';
  
  document.addEventListener('DOMContentLoaded', () => {
    const session = window.AppLayout.init({
      pageId: 'settings',
      title: 'Settings',
      allowedRoles: ['admin', 'teacher'],
    });
    if (!session) return;
    
    currentUser = session;
    loadValues();
    bindEvents();
    window.AppAnim?.animateEntrance('[data-gsap-fade]');
  });
  
  function loadValues() {
    const settings = window.DB.settings.get();
    const userRecord = window.DB.users.getById(currentUser.userId);
    
    pendingAvatar = userRecord?.avatar || currentUser.avatar || window.AppConfig.createAvatarSVG(currentUser.name);
    document.getElementById('profAvatarPreview').src = pendingAvatar;
    document.getElementById('profName').value = userRecord?.name || currentUser.name;
    document.getElementById('profEmail').value = userRecord?.email || currentUser.email;
    document.getElementById('profRoleBadge').textContent = `Signed in as ${currentUser.role.toUpperCase()}`;
    
    pendingLogo = settings.schoolLogo || '';
    document.getElementById('schoolLogoPreview').src =
      pendingLogo || window.AppConfig.createAvatarSVG(settings.schoolName || 'School', '#02223A');
    document.getElementById('schName').value = settings.schoolName || '';
    document.getElementById('schAddress').value = settings.schoolAddress || '';
    document.getElementById('schYear').value = settings.academicYear || '2026-2027';
    document.getElementById('schSemester').value = settings.semester || '1st Semester';
    
    if (currentUser.role !== 'admin') {
      document.getElementById('schoolCardSub').textContent = 'View-only (Managed by Administrator)';
      ['schName', 'schAddress', 'schYear', 'schSemester'].forEach((id) => {
        document.getElementById(id).disabled = true;
      });
      document.getElementById('schoolLogoLabel').classList.add('hidden');
      document.getElementById('removeSchoolLogoBtn').classList.add('hidden');
      document.getElementById('saveSchoolBtn').classList.add('hidden');
    }
    
    document.getElementById('prefLateGrace').value = settings.lateGraceMinutes ?? 15;
    document.getElementById('prefHaptics').checked = settings.allowSwipeHaptics !== false;
    document.getElementById('prefAnimations').checked = settings.enableAnimations !== false;
  }
  
  function bindEvents() {
    document.getElementById('profAvatarInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      compressImage(file, 200, (dataUrl) => {
        pendingAvatar = dataUrl;
        document.getElementById('profAvatarPreview').src = dataUrl;
      });
    });
    
    document.getElementById('schoolLogoInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      compressImage(file, 200, (dataUrl) => {
        pendingLogo = dataUrl;
        document.getElementById('schoolLogoPreview').src = dataUrl;
      });
    });
    
    document.getElementById('removeSchoolLogoBtn')?.addEventListener('click', () => {
      pendingLogo = '';
      const schName = document.getElementById('schName').value || 'School';
      document.getElementById('schoolLogoPreview').src = window.AppConfig.createAvatarSVG(schName, '#02223A');
    });
    
    document.getElementById('profileForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('profName').value.trim();
      const email = document.getElementById('profEmail').value.trim().toLowerCase();
      
      if (!name || !email) {
        window.Notify.error('Missing Fields', 'Full name and email address are required.');
        return;
      }
      
      window.DB.users.update(currentUser.userId, { name, email, avatar: pendingAvatar });
      if (currentUser.teacherId) {
        window.DB.teachers.update(currentUser.teacherId, {
          fullName: name,
          email,
          avatar: pendingAvatar,
        });
      }
      window.Auth.updateSessionUser({ name, email, avatar: pendingAvatar });
      window.Notify.success('Profile Saved', 'Your profile details have been updated.');
      setTimeout(() => window.location.reload(), 550);
    });
    
    document.getElementById('passwordForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const curr = document.getElementById('currPass').value;
      const next = document.getElementById('newPass').value;
      const conf = document.getElementById('confirmPass').value;
      
      if (!curr || !next || !conf) {
        window.Notify.error('Missing Fields', 'Please fill out all password fields.');
        return;
      }
      
      const userRecord = window.DB.users.getById(currentUser.userId);
      if (!userRecord || userRecord.password !== curr) {
        window.Notify.error('Incorrect Password', 'Current password does not match.');
        return;
      }
      if (next.length < 6) {
        window.Notify.error('Weak Password', 'New password must be at least 6 characters.');
        return;
      }
      if (next !== conf) {
        window.Notify.error('Mismatch', 'New password and confirmation do not match.');
        return;
      }
      
      window.DB.users.update(currentUser.userId, { password: next });
      document.getElementById('passwordForm').reset();
      window.Notify.success('Password Updated', 'Use your new password on next sign in.');
    });
    
    document.getElementById('schoolForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (currentUser.role !== 'admin') return;
      
      const schoolName = document.getElementById('schName').value.trim();
      const schoolAddress = document.getElementById('schAddress').value.trim();
      const academicYear = document.getElementById('schYear').value.trim();
      const semester = document.getElementById('schSemester').value;
      
      if (!schoolName || !academicYear) {
        window.Notify.error('Missing Fields', 'School name and academic year are required.');
        return;
      }
      
      window.DB.settings.update({
        schoolName,
        schoolAddress,
        academicYear,
        semester,
        schoolLogo: pendingLogo,
      });
      
      window.Notify.success('School Info Updated', schoolName);
      setTimeout(() => window.location.reload(), 550);
    });
    
    document.getElementById('prefsForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const lateGraceMinutes = parseInt(document.getElementById('prefLateGrace').value, 10) || 15;
      const allowSwipeHaptics = document.getElementById('prefHaptics').checked;
      const enableAnimations = document.getElementById('prefAnimations').checked;
      
      window.DB.settings.update({ lateGraceMinutes, allowSwipeHaptics, enableAnimations });
      window.Notify.success('Preferences Saved', 'Attendance and UI preferences updated.');
    });
    
    document.getElementById('resetDemoDataBtn')?.addEventListener('click', async () => {
      const ok = await window.Notify.confirm({
        title: 'Reset All Demo Data?',
        text: 'This clears localStorage changes and restores the original mock students, teachers, and records.',
        confirmText: 'Reset Data',
        danger: true,
      });
      if (!ok) return;
      
      window.DB.resetDemoData();
      window.Notify.success('Demo Data Restored', 'Signing out to refresh session...');
      setTimeout(() => window.Auth.logout(), 700);
    });
  }
  
  function compressImage(file, maxSize, callback) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }
})(window);