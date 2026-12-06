/**
 * AttendFlow - Role-Based Dashboard Module (Admin & Teacher)
 */
(function (window) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const session = window.AppLayout.init({
      pageId: 'dashboard',
      title: 'Dashboard',
      allowedRoles: ['admin', 'teacher'],
    });
    if (!session) return;

    const today = window.AppConfig.getTodayISO();
    const settings = window.DB.settings.get();
    const students = window.DB.students.getAll().filter((s) => s.status !== 'archived');
    const teachers = window.DB.teachers.getAll();
    const sections = window.DB.sections.getAll();
    const subjects = window.DB.subjects.getAll();
    const assignments = window.DB.assignments.getAll();
    const allSessions = window.DB.attendanceSessions.getAll();
    const allRecords = window.DB.attendanceRecords.getAll();

    const isAdmin = session.role === 'admin';

    // Filter data based on role
    const myAssignments = isAdmin
      ? assignments
      : assignments.filter((a) => a.teacherId === session.teacherId);

    const mySectionIds = [...new Set(myAssignments.map((a) => a.sectionId))];
    const scopedStudents = isAdmin
      ? students
      : students.filter((s) => mySectionIds.includes(s.sectionId));

    const scopedRecordsToday = allRecords.filter((r) => {
      const sameDay = r.date === today;
      return isAdmin ? sameDay : sameDay && r.teacherId === session.teacherId;
    });

    const presentToday = scopedRecordsToday.filter((r) => r.status === 'present').length;
    const absentToday = scopedRecordsToday.filter((r) => r.status === 'absent').length;
    const lateToday = scopedRecordsToday.filter((r) => r.status === 'late').length;

    renderHero({ session, settings, today, isAdmin, myAssignments });
    renderKPIs({
      isAdmin,
      totalStudents: scopedStudents.length,
      totalTeachers: teachers.length,
      totalSections: isAdmin ? sections.length : mySectionIds.length,
      totalClasses: myAssignments.length,
      presentToday,
      absentToday,
      lateToday,
    });

    if (isAdmin) {
      renderAdminQuickShortcuts();
    } else {
      renderTeacherAssignedClasses({ myAssignments, sections, subjects, students });
    }

    renderAttendanceStats({
      isAdmin,
      sections,
      mySectionIds,
      allRecords: isAdmin
        ? allRecords
        : allRecords.filter((r) => r.teacherId === session.teacherId),
    });

    renderRecentActivities({
      isAdmin,
      sessions: isAdmin
        ? allSessions
        : allSessions.filter((s) => s.teacherId === session.teacherId),
      sections,
      subjects,
      teachers,
    });

    window.AppAnim.animateEntrance('[data-gsap-fade]');
  });

  function renderHero({ session, settings, today, isAdmin, myAssignments }) {
    const heroEl = document.getElementById('dashboardHero');
    if (!heroEl) return;

    const firstName = session.name.split(' ').slice(-1)[0];
    const greeting = getGreeting();

    if (isAdmin) {
      heroEl.innerHTML = `
        <div class="dashboard-hero__meta">
          <div class="dashboard-hero__badge">
            <i class="ph-fill ph-shield-check"></i>
            <span>Admin Overview &bull; ${window.AppConfig.formatDate(today)}</span>
          </div>
          <h2 class="dashboard-hero__title">${greeting}, ${session.name}</h2>
          <p class="dashboard-hero__subtitle">
            ${settings.schoolName || 'AttendFlow Academy'} &bull; ${settings.academicYear || '2026-2027'} (${settings.semester || '1st Semester'})
          </p>
        </div>
        <div class="dashboard-hero__actions">
          <a href="./students.html" class="btn btn--hero-light btn--shimmer">
            <i class="ph-bold ph-user-plus"></i>
            <span>Register Student</span>
          </a>
          <a href="./reports.html" class="btn btn--hero-glass">
            <i class="ph-bold ph-chart-bar"></i>
            <span>View Reports</span>
          </a>
        </div>
      `;
    } else {
      heroEl.innerHTML = `
        <div class="dashboard-hero__meta">
          <div class="dashboard-hero__badge">
            <i class="ph-fill ph-chalkboard-teacher"></i>
            <span>Teacher Portal &bull; ${window.AppConfig.formatDate(today)}</span>
          </div>
          <h2 class="dashboard-hero__title">${greeting}, ${firstName}!</h2>
          <p class="dashboard-hero__subtitle">
            You have ${myAssignments.length} assigned class${myAssignments.length === 1 ? '' : 'es'} ready for swipe attendance.
          </p>
        </div>
        <div class="dashboard-hero__actions">
          <a href="./attendance.html" class="btn btn--hero-light btn--shimmer">
            <i class="ph-bold ph-cards"></i>
            <span>Start Swipe Attendance</span>
          </a>
          <a href="./records.html" class="btn btn--hero-glass">
            <i class="ph-bold ph-clipboard-text"></i>
            <span>My Records</span>
          </a>
        </div>
      `;
    }
  }

  function renderKPIs(data) {
    const grid = document.getElementById('kpiGrid');
    if (!grid) return;

    if (data.isAdmin) {
      grid.className = 'grid-stats';
      grid.innerHTML = `
        ${kpiCard('Total Students', data.totalStudents, 'ph-student', 'primary', 'Active enrolled')}
        ${kpiCard('Total Teachers', data.totalTeachers, 'ph-chalkboard-teacher', 'neutral', 'Faculty accounts')}
        ${kpiCard('Total Sections', data.totalSections, 'ph-books', 'neutral', 'Active classes')}
        ${kpiCard('Present Today', data.presentToday, 'ph-check-circle', 'present', 'Checked in')}
        ${kpiCard('Absent Today', data.absentToday, 'ph-x-circle', 'absent', 'Marked absent')}
        ${kpiCard('Late Today', data.lateToday, 'ph-clock-countdown', 'late', 'Tardy arrivals')}
      `;
    } else {
      grid.className = 'grid-stats--4';
      grid.innerHTML = `
        ${kpiCard('My Students', data.totalStudents, 'ph-student', 'primary', `Across ${data.totalSections} sections`)}
        ${kpiCard('Present Today', data.presentToday, 'ph-check-circle', 'present', 'Recorded today')}
        ${kpiCard('Absent Today', data.absentToday, 'ph-x-circle', 'absent', 'Recorded today')}
        ${kpiCard('Late Today', data.lateToday, 'ph-clock-countdown', 'late', 'Recorded today')}
      `;
    }
  }

  function kpiCard(label, value, icon, tone, foot) {
    return `
      <article class="stat-card" data-gsap-fade>
        <div class="stat-card__top">
          <span class="stat-card__label">${label}</span>
          <div class="stat-card__icon stat-card__icon--${tone}">
            <i class="ph-bold ${icon}"></i>
          </div>
        </div>
        <div class="stat-card__value">${value}</div>
        <div class="stat-card__foot">${foot}</div>
      </article>
    `;
  }

  function renderAdminQuickShortcuts() {
    const container = document.getElementById('roleMiddleSection');
    if (!container) return;

    container.innerHTML = `
      <section style="margin-top:1.15rem;" data-gsap-fade>
        <div class="quick-links-grid">
          <a href="./students.html" class="quick-link-tile">
            <i class="ph-duotone ph-student"></i>
            <span>Manage Students</span>
          </a>
          <a href="./teachers.html" class="quick-link-tile">
            <i class="ph-duotone ph-chalkboard-teacher"></i>
            <span>Manage Teachers</span>
          </a>
          <a href="./classes.html" class="quick-link-tile">
            <i class="ph-duotone ph-books"></i>
            <span>Class &amp; Sections</span>
          </a>
          <a href="./attendance.html" class="quick-link-tile">
            <i class="ph-duotone ph-cards"></i>
            <span>Swipe Attendance</span>
          </a>
        </div>
      </section>
    `;
  }

  function renderTeacherAssignedClasses({ myAssignments, sections, subjects, students }) {
    const container = document.getElementById('roleMiddleSection');
    if (!container) return;

    const cardsHtml = myAssignments.length
      ? myAssignments
          .map((cls) => {
            const sec = sections.find((s) => s.id === cls.sectionId);
            const sub = subjects.find((s) => s.id === cls.subjectId);
            const count = students.filter((st) => st.sectionId === cls.sectionId).length;

            return `
              <div class="class-quick-card">
                <div>
                  <div class="class-quick-card__head">
                    <div>
                      <div class="class-quick-card__subject">${sub ? sub.name : 'Subject'}</div>
                      <div class="class-quick-card__section">${cls.gradeLevel} &bull; ${sec ? sec.name : 'Section'} (${count} students)</div>
                    </div>
                    <span class="badge badge--primary">${sub ? sub.code : ''}</span>
                  </div>
                </div>
                <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;">
                  <span class="class-quick-card__schedule">
                    <i class="ph ph-clock"></i>
                    <span>${cls.schedule || 'Schedule TBA'}</span>
                  </span>
                  <a href="./attendance.html?assignment=${encodeURIComponent(cls.id)}" class="btn btn--primary btn--sm">
                    <i class="ph-bold ph-hand-swipe-right"></i>
                    <span>Take Attendance</span>
                  </a>
                </div>
              </div>
            `;
          })
          .join('')
      : `<div class="empty-state">
           <div class="empty-state__icon"><i class="ph ph-books"></i></div>
           <div class="empty-state__title">No Assigned Classes Yet</div>
           <p class="empty-state__desc">Ask your administrator to assign sections and subjects to your account.</p>
         </div>`;

    container.innerHTML = `
      <section class="card" style="margin-top:1.15rem;" data-gsap-fade>
        <div class="card__header">
          <div>
            <h3 class="card__title">My Assigned Classes</h3>
            <p class="card__subtitle">Tap any class to launch Swipe Attendance immediately</p>
          </div>
          <a href="./attendance.html" class="btn btn--outline btn--sm">All Classes</a>
        </div>
        <div class="card__body">
          <div class="class-quick-grid">${cardsHtml}</div>
        </div>
      </section>
    `;
  }

  function renderAttendanceStats({ isAdmin, sections, mySectionIds, allRecords }) {
    const container = document.getElementById('attendanceStatsBody');
    if (!container) return;

    const total = allRecords.length;
    const presentOrLate = allRecords.filter((r) => r.status === 'present' || r.status === 'late').length;
    const overallPct = total > 0 ? Math.round((presentOrLate / total) * 100) : 0;

    const circumference = 2 * Math.PI * 30; // r = 30
    const dashOffset = circumference - (overallPct / 100) * circumference;

    const visibleSections = isAdmin
      ? sections
      : sections.filter((s) => mySectionIds.includes(s.id));

    const barsHtml = visibleSections
      .map((sec) => {
        const secRecs = allRecords.filter((r) => r.sectionId === sec.id);
        const secPresent = secRecs.filter((r) => r.status === 'present' || r.status === 'late').length;
        const pct = secRecs.length ? Math.round((secPresent / secRecs.length) * 100) : 0;
        const fillClass = pct >= 85 ? 'progress-fill--present' : pct >= 60 ? '' : 'progress-fill--late';

        return `
          <div class="section-stat-item">
            <div class="section-stat-item__head">
              <span class="section-stat-item__name">${sec.name} <span class="text-secondary" style="font-weight:400;">(${sec.gradeLevel})</span></span>
              <span class="section-stat-item__pct">${secRecs.length ? pct + '%' : 'No data'}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${fillClass}" style="width: ${pct}%;"></div>
            </div>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="rate-summary">
        <div class="rate-ring">
          <svg viewBox="0 0 74 74">
            <circle class="rate-ring__bg" cx="37" cy="37" r="30"></circle>
            <circle class="rate-ring__fill" cx="37" cy="37" r="30"
              stroke-dasharray="${circumference}"
              stroke-dashoffset="${dashOffset}"></circle>
          </svg>
          <div class="rate-ring__value">${overallPct}%</div>
        </div>
        <div class="rate-summary__info">
          <h4>Overall Attendance Rate</h4>
          <p>${presentOrLate} attended out of ${total} recorded check-ins across all sessions.</p>
        </div>
      </div>

      <div class="section-stat-list">
        ${barsHtml || '<p class="text-secondary" style="font-size:0.84rem;">No section attendance records yet.</p>'}
      </div>
    `;
  }

  function renderRecentActivities({ sessions, sections, subjects, teachers }) {
    const container = document.getElementById('recentActivitiesBody');
    if (!container) return;

    const sorted = [...sessions]
      .sort((a, b) => new Date(b.completedAt || b.startedAt) - new Date(a.completedAt || a.startedAt))
      .slice(0, 5);

    if (!sorted.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__icon"><i class="ph ph-clipboard-text"></i></div>
          <div class="empty-state__title">No Attendance Sessions Yet</div>
          <p class="empty-state__desc">Completed attendance sessions will appear here in real time.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="activity-list">
        ${sorted
          .map((sess) => {
            const sec = sections.find((s) => s.id === sess.sectionId);
            const sub = subjects.find((s) => s.id === sess.subjectId);
            const tch = teachers.find((t) => t.id === sess.teacherId);
            const pct = sess.totalStudents
              ? Math.round(((sess.presentCount + (sess.lateCount || 0)) / sess.totalStudents) * 100)
              : 0;

            return `
              <div class="activity-item">
                <div class="activity-item__left">
                  <div class="activity-item__icon">
                    <i class="ph-bold ph-check-square-offset"></i>
                  </div>
                  <div class="truncate">
                    <div class="activity-item__title truncate">
                      ${sec ? sec.name : 'Section'} &bull; ${sub ? sub.name : 'Subject'}
                    </div>
                    <div class="activity-item__meta">
                      ${tch ? tch.fullName : 'Teacher'} &bull; ${window.AppConfig.formatDate(sess.date)}
                    </div>
                    <div class="activity-item__counts">
                      <span class="badge badge--present">${sess.presentCount || 0} Present</span>
                      <span class="badge badge--absent">${sess.absentCount || 0} Absent</span>
                      ${sess.lateCount ? `<span class="badge badge--late">${sess.lateCount} Late</span>` : ''}
                    </div>
                  </div>
                </div>
                <div class="activity-item__right">
                  <span class="badge badge--neutral">${pct}%</span>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function getGreeting() {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 18) return 'Good afternoon';
    return 'Good evening';
  }
})(window);// Dashboard module
