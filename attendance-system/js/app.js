/**
 * AttendFlow - Application Configuration, Grouped Navigation & Helpers
 */
(function(window) {
  'use strict';
  
  const AppConfig = {
    APP_NAME: 'AttendFlow',
    APP_TAGLINE: 'Student Attendance Monitoring System',
    VERSION: '1.0.0-prototype',
    STORAGE_PREFIX: 'attendflow_v1_',
    
    ROLES: {
      ADMIN: 'admin',
      TEACHER: 'teacher',
    },
    
    STATUS: {
      PRESENT: 'present',
      ABSENT: 'absent',
      LATE: 'late',
    },
    
    SUPABASE_CONFIG: {
      enabled: false,
      url: '',
      anonKey: '',
    },
    
    NAV_GROUPS: [
      { id: 'overview', label: 'Overview' },
      { id: 'management', label: 'Management' },
      { id: 'system', label: 'Logs & System' },
    ],
    
    NAV_ITEMS: [
      { id: 'dashboard', label: 'Dashboard', icon: 'ph-squares-four', path: 'dashboard.html', group: 'overview', roles: ['admin', 'teacher'], bottomNav: true },
      { id: 'attendance', label: 'Attendance', icon: 'ph-cards', path: 'attendance.html', group: 'overview', roles: ['teacher', 'admin'], bottomNav: true },
      { id: 'students', label: 'Students', icon: 'ph-student', path: 'students.html', group: 'management', roles: ['admin'], bottomNav: false },
      { id: 'teachers', label: 'Teachers', icon: 'ph-chalkboard-teacher', path: 'teachers.html', group: 'management', roles: ['admin'], bottomNav: false },
      { id: 'classes', label: 'Classes', icon: 'ph-books', path: 'classes.html', group: 'management', roles: ['admin'], bottomNav: false },
      { id: 'records', label: 'Records', icon: 'ph-clipboard-text', path: 'records.html', group: 'system', roles: ['admin', 'teacher'], bottomNav: true },
      { id: 'reports', label: 'Reports', icon: 'ph-chart-line-up', path: 'reports.html', group: 'system', roles: ['admin', 'teacher'], bottomNav: true },
      { id: 'settings', label: 'Settings', icon: 'ph-gear-six', path: 'settings.html', group: 'system', roles: ['admin', 'teacher'], bottomNav: false },
    ],
    
    resolvePath(targetPath) {
      return './' + targetPath.replace(/^\.?\//, '');
    },
    
    navigateTo(targetPath) {
      window.location.href = this.resolvePath(targetPath);
    },
    
    formatDate(dateInput) {
      const d = dateInput ? new Date(dateInput) : new Date();
      return d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    },
    
    getTodayISO() {
      const now = new Date();
      const offset = now.getTimezoneOffset();
      const local = new Date(now.getTime() - offset * 60000);
      return local.toISOString().split('T')[0];
    },
    
    createAvatarSVG(name, bgHex = '#02223A') {
      const parts = (name || 'User').trim().split(/\s+/);
      const initials =
        parts.length >= 2 ?
        (parts[0][0] + parts[parts.length - 1][0]).toUpperCase() :
        parts[0].slice(0, 2).toUpperCase();
      
      const palette = ['#02223A', '#0A3B5E', '#16A36A', '#1B4965', '#275D82', '#3A6073'];
      let hash = 0;
      for (let i = 0; i < (name || '').length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
      }
      const chosenColor = bgHex === 'auto' ? palette[Math.abs(hash) % palette.length] : bgHex;
      
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
        <rect width="160" height="160" rx="80" fill="${chosenColor}"/>
        <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle"
          font-family="Poppins, Arial, sans-serif" font-size="56" font-weight="600" fill="#F4FAFC">${initials}</text>
      </svg>`;
      return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    },
  };
  
  window.AppConfig = AppConfig;
})(window);