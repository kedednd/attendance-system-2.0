/**
 * AttendFlow - Responsive App Shell Controller (Sticky Topbar with Page Icon + Right Sidebar)
 */
(function(window) {
  'use strict';
  
  const Layout = {
    init({ pageId = 'dashboard', title = 'Dashboard', allowedRoles = ['admin', 'teacher'] } = {}) {
      const session = window.Auth.requireAuth(allowedRoles);
      if (!session) return null;
      
      const settings = window.DB.settings.get();
      const navItems = window.AppConfig.NAV_ITEMS.filter((item) =>
        item.roles.includes(session.role)
      );
      
      this.renderShell({ session, settings, navItems, pageId, title });
      this.bindEvents();
      
      return session;
    },
    
    renderShell({ session, settings, navItems, pageId, title }) {
      const shell = document.getElementById('appShell');
      if (!shell) return;
      
      const existingMain = document.getElementById('pageContent');
      const mainInnerHtml = existingMain ? existingMain.innerHTML : '';
      
      const currentNav =
        navItems.find((item) => item.id === pageId) ||
        window.AppConfig.NAV_ITEMS.find((item) => item.id === pageId);
      const pageIconClass = currentNav ? currentNav.icon : 'ph-squares-four';
      
      const brandMark = settings.schoolLogo ?
        `<img src="${settings.schoolLogo}" alt="Logo" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;" />` :
        '<i class="ph-bold ph-graduation-cap"></i>';
      
      const groups = window.AppConfig.NAV_GROUPS || [
        { id: 'overview', label: 'Overview' },
        { id: 'management', label: 'Management' },
        { id: 'system', label: 'Logs & System' },
      ];
      
      const sidebarGroupsHtml = groups
        .map((group) => {
          const groupItems = navItems.filter((item) => item.group === group.id);
          if (!groupItems.length) return '';
          
          const linksHtml = groupItems
            .map(
              (item) => `
              <a href="${window.AppConfig.resolvePath(item.path)}" class="sidebar__link ${item.id === pageId ? 'is-active' : ''}">
                <i class="ph ${item.icon}"></i>
                <span>${item.label}</span>
              </a>`
            )
            .join('');
          
          return `
            <div class="sidebar__group">
              <div class="sidebar__group-label">${group.label}</div>
              ${linksHtml}
            </div>
          `;
        })
        .join('');
      
      const bottomItems = navItems.filter((item) => item.bottomNav).slice(0, 4);
      const bottomNavHtml = bottomItems
        .map(
          (item) => `
          <a href="${window.AppConfig.resolvePath(item.path)}" class="bottom-nav__item ${item.id === pageId ? 'is-active' : ''}">
            <i class="${item.id === pageId ? 'ph-fill' : 'ph'} ${item.icon}"></i>
            <span>${item.label}</span>
          </a>`
        )
        .join('');
      
      const roleLabel = session.role === 'admin' ? 'Administrator' : 'Teacher';
      
      shell.innerHTML = `
        <div id="sidebarBackdrop" class="sidebar-backdrop"></div>

        <aside id="appSidebar" class="sidebar" aria-label="Primary Navigation">
          <div class="sidebar__brand">
            <div class="sidebar__logo-wrap">
              <div class="sidebar__logo-mark">${brandMark}</div>
              <div class="truncate">
                <div class="sidebar__brand-name truncate">${window.AppConfig.APP_NAME}</div>
                <div style="font-size:0.68rem; color:rgba(244,250,252,0.72);" class="truncate">
                  ${settings.schoolName || 'School Portal'}
                </div>
              </div>
            </div>
            <button type="button" id="closeSidebarBtn" class="btn-icon" style="color:#F4FAFC;" aria-label="Close menu">
              <i class="ph ph-x" style="font-size:1.25rem;"></i>
            </button>
          </div>

          <nav class="sidebar__nav">
            ${sidebarGroupsHtml}
          </nav>

          <div class="sidebar__footer">
            <button type="button" id="sidebarLogoutBtn" class="sidebar__link" style="width:100%; color:#FCA5A5;">
              <i class="ph ph-sign-out"></i>
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        <div class="main-wrapper">
          <header class="topbar">
            <div class="topbar__left">
              <div class="topbar__title-icon" aria-hidden="true">
                <i class="ph-fill ${pageIconClass}"></i>
              </div>
              <div class="truncate">
                <h1 class="topbar__title truncate">${title}</h1>
              </div>
            </div>

            <div class="topbar__right">
              <span class="badge badge--neutral" style="display:none;" id="topbarYearBadge">
                <i class="ph ph-calendar-blank"></i>
                <span>${settings.academicYear || '2026-2027'}</span>
              </span>

              <a href="${window.AppConfig.resolvePath('settings.html')}" class="topbar__user-pill" title="Profile & Settings">
                <img src="${session.avatar || window.AppConfig.createAvatarSVG(session.name)}" alt="${session.name}" class="avatar avatar--sm" />
                <div class="topbar__user-meta">
                  <span class="topbar__user-name truncate" style="max-width:130px;">${session.name}</span>
                  <span class="topbar__user-role">${roleLabel}</span>
                </div>
              </a>

              <button type="button" id="mobileMenuBtn" class="btn btn--outline btn-icon" aria-label="Open menu">
                <i class="ph-bold ph-list" style="font-size:1.2rem;"></i>
              </button>
            </div>
          </header>

          <main id="pageContent" class="page-content">
            ${mainInnerHtml}
          </main>
        </div>

        <nav class="bottom-nav" aria-label="Mobile Bottom Navigation">
          ${bottomNavHtml}
          <button type="button" id="bottomMoreBtn" class="bottom-nav__item" aria-label="More options">
            <i class="ph ph-list"></i>
            <span>Menu</span>
          </button>
        </nav>
      `;
      
      const yrBadge = document.getElementById('topbarYearBadge');
      if (yrBadge && window.innerWidth >= 640) {
        yrBadge.style.display = 'inline-flex';
      }
    },
    
    bindEvents() {
      const sidebar = document.getElementById('appSidebar');
      const backdrop = document.getElementById('sidebarBackdrop');
      const openBtn = document.getElementById('mobileMenuBtn');
      const closeBtn = document.getElementById('closeSidebarBtn');
      const bottomMoreBtn = document.getElementById('bottomMoreBtn');
      const logoutBtn = document.getElementById('sidebarLogoutBtn');
      
      const openSidebar = () => {
        sidebar?.classList.add('is-open');
        backdrop?.classList.add('is-visible');
        document.body.style.overflow = 'hidden';
      };
      
      const closeSidebar = () => {
        sidebar?.classList.remove('is-open');
        backdrop?.classList.remove('is-visible');
        document.body.style.overflow = '';
      };
      
      openBtn?.addEventListener('click', openSidebar);
      bottomMoreBtn?.addEventListener('click', openSidebar);
      closeBtn?.addEventListener('click', closeSidebar);
      backdrop?.addEventListener('click', closeSidebar);
      
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeSidebar();
      });
      
      logoutBtn?.addEventListener('click', async () => {
        closeSidebar();
        const confirmed = await window.Notify.confirm({
          title: 'Sign out of AttendFlow?',
          text: 'Your local session will end. Saved records remain stored.',
          confirmText: 'Sign Out',
          danger: true,
        });
        if (confirmed) {
          window.Auth.logout();
        }
      });
    },
  };
  
  window.AppLayout = Layout;
})(window);