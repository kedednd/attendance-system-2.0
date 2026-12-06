/**
 * AttendFlow - Attendance Records Module (Daily / Weekly / Monthly + Edit & Details)
 */
(function (window) {
  'use strict';

  let activePeriod = 'daily';
  let currentUser = null;

  document.addEventListener('DOMContentLoaded', () => {
    const session = window.AppLayout.init({
      pageId: 'records',
      title: 'Records',
      allowedRoles: ['admin', 'teacher'],
    });
    if (!session) return;

    currentUser = session;
    document.getElementById('recDateFilter').value = window.AppConfig.getTodayISO();

    populateFilters();
    renderRecords();
    bindEvents();
    window.AppAnim?.animateEntrance('[data-gsap-fade]');
  });

  function populateFilters() {
    const grades = window.DB.gradeLevels.getAll();
    const sections = window.DB.sections.getAll();
    const subjects = window.DB.subjects.getAll();

    const gSel = document.getElementById('recGradeFilter');
    const secSel = document.getElementById('recSectionFilter');
    const subSel = document.getElementById('recSubjectFilter');

    grades.forEach((g) => {
      gSel.innerHTML += `<option value="${g.name}">${g.name}</option>`;
    });
    sections.forEach((s) => {
      secSel.innerHTML += `<option value="${s.id}">${s.name}</option>`;
    });
    subjects.forEach((sub) => {
      subSel.innerHTML += `<option value="${sub.id}">${sub.code} — ${sub.name}</option>`;
    });
  }

  function getScopedRecords() {
    const all = window.DB.attendanceRecords.getAll();
    if (currentUser.role === 'teacher') {
      return all.filter((r) => r.teacherId === currentUser.teacherId);
    }
    return all;
  }

  function matchesPeriod(recordDateStr, refDateStr) {
    if (activePeriod === 'all') return true;
    const ref = refDateStr || window.AppConfig.getTodayISO();

    if (activePeriod === 'daily') {
      return recordDateStr === ref;
    }

    if (activePeriod === 'weekly') {
      const refDate = new Date(ref + 'T00:00:00');
      const recDate = new Date(recordDateStr + 'T00:00:00');
      const diffDays = (refDate - recDate) / (1000 * 60 * 60 * 24);
      return diffDays >= 0 && diffDays < 7;
    }

    if (activePeriod === 'monthly') {
      return recordDateStr.slice(0, 7) === ref.slice(0, 7);
    }

    return true;
  }

  function renderRecords() {
    const grid = document.getElementById('recordsGrid');
    const meta = document.getElementById('recordsCountMeta');

    const search = document.getElementById('recSearchInput').value.trim().toLowerCase();
    const grade = document.getElementById('recGradeFilter').value;
    const sectionId = document.getElementById('recSectionFilter').value;
    const subjectId = document.getElementById('recSubjectFilter').value;
    const dateVal = document.getElementById('recDateFilter').value;
    const statusVal = document.getElementById('recStatusFilter').value;

    const students = window.DB.students.getAll();
    const sections = window.DB.sections.getAll();
    const subjects = window.DB.subjects.getAll();
    const teachers = window.DB.teachers.getAll();

    const records = getScopedRecords()
      .filter((r) => {
        const stu = students.find((s) => s.id === r.studentId);
        const matchSearch =
          !search ||
          (stu &&
            (stu.fullName.toLowerCase().includes(search) ||
              stu.studentId.toLowerCase().includes(search)));
        const matchGrade = !grade || r.gradeLevel === grade;
        const matchSection = !sectionId || r.sectionId === sectionId;
        const matchSubject = !subjectId || r.subjectId === subjectId;
        const matchStatus = !statusVal || r.status === statusVal;
        const matchPeriod = matchesPeriod(r.date, dateVal);

        return (
          matchSearch &&
          matchGrade &&
          matchSection &&
          matchSubject &&
          matchStatus &&
          matchPeriod
        );
      })
      .sort((a, b) => new Date(b.timestamp || b.date) - new Date(a.timestamp || a.date));

    meta.textContent = `Showing ${records.length} attendance record${records.length === 1 ? '' : 's'} (${activePeriod})`;

    if (!records.length) {
      grid.innerHTML = `
        <div class="card" style="grid-column: 1 / -1;">
          <div class="empty-state">
            <div class="empty-state__icon"><i class="ph ph-clipboard-text"></i></div>
            <div class="empty-state__title">No Attendance Records Found</div>
            <p class="empty-state__desc">Try switching to Weekly / Monthly / All Logs or adjusting your filters.</p>
          </div>
        </div>
      `;
      return;
    }

    grid.innerHTML = records
      .map((rec) => {
        const stu = students.find((s) => s.id === rec.studentId);
        const sec = sections.find((s) => s.id === rec.sectionId);
        const sub = subjects.find((s) => s.id === rec.subjectId);
        const tch = teachers.find((t) => t.id === rec.teacherId);

        const badgeCls =
          rec.status === 'present'
            ? 'badge--present'
            : rec.status === 'late'
            ? 'badge--late'
            : 'badge--absent';

        return `
          <article class="entity-card">
            <div class="entity-card__head">
              <div class="entity-card__identity">
                <img src="${stu ? stu.avatar : window.AppConfig.createAvatarSVG('Student')}" alt="Student" class="avatar" />
                <div class="entity-card__info">
                  <div class="entity-card__name truncate">${stu ? stu.fullName : 'Unknown Student'}</div>
                  <div class="entity-card__sub">ID: ${stu ? stu.studentId : '—'} &bull; ${window.AppConfig.formatDate(rec.date)}</div>
                </div>
              </div>
              <span class="badge ${badgeCls}" style="text-transform:capitalize;">${rec.status}</span>
            </div>

            <div class="entity-card__meta">
              <span class="badge badge--neutral">${sec ? sec.name : 'Section'}</span>
              <span class="badge badge--primary">${sub ? sub.name : 'Subject'}</span>
            </div>

            <div style="font-size:0.74rem;color:var(--color-text-secondary);">
              Checked by: <strong>${tch ? tch.fullName : 'Faculty'}</strong>
            </div>

            <div class="entity-card__actions">
              <button type="button" class="btn btn--outline btn-rec-view" data-id="${rec.id}">
                <i class="ph ph-eye"></i><span>Details</span>
              </button>
              <button type="button" class="btn btn--secondary btn-rec-edit" data-id="${rec.id}">
                <i class="ph ph-pencil-simple"></i><span>Edit Status</span>
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function bindEvents() {
    const pillTabsEl = document.querySelector('.pill-tabs');
    pillTabsEl?.addEventListener('click', (e) => {
      const tab = e.target.closest('.pill-tab');
      if (!tab || tab.dataset.tab === activePeriod) return;
      activePeriod = tab.dataset.tab;
      window.AppAnim?.syncCarouselTab(pillTabsEl, activePeriod);
      renderRecords();
    });

    [
      'recSearchInput',
      'recGradeFilter',
      'recSectionFilter',
      'recSubjectFilter',
      'recDateFilter',
      'recStatusFilter',
    ].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderRecords);
      document.getElementById(id)?.addEventListener('change', renderRecords);
    });

    document.getElementById('closeRecordModalBtn')?.addEventListener('click', closeModal);

    document.getElementById('recordsGrid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-id]');
      if (!btn) return;
      const rec = window.DB.attendanceRecords.getById(btn.dataset.id);
      if (!rec) return;

      if (btn.classList.contains('btn-rec-view')) {
        openDetailsModal(rec);
      } else if (btn.classList.contains('btn-rec-edit')) {
        openEditModal(rec);
      }
    });
  }

  function openDetailsModal(rec) {
    const stu = window.DB.students.getById(rec.studentId);
    const sec = window.DB.sections.getById(rec.sectionId);
    const sub = window.DB.subjects.getById(rec.subjectId);
    const tch = window.DB.teachers.getById(rec.teacherId);

    const timeStr = rec.timestamp
      ? new Date(rec.timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
      : '—';

    document.getElementById('recordModalTitle').textContent = 'Attendance Details';
    document.getElementById('recordModalBody').innerHTML = `
      <div style="display:flex;align-items:center;gap:0.85rem;padding-bottom:0.85rem;border-bottom:1px solid var(--color-border-light);">
        <img src="${stu ? stu.avatar : ''}" alt="Student" class="avatar avatar--lg" />
        <div style="min-width:0;">
          <div style="font-weight:700;font-size:1rem;" class="truncate">${stu ? stu.fullName : 'Student'}</div>
          <div style="font-size:0.78rem;color:var(--color-text-secondary);">ID: ${stu ? stu.studentId : '—'}</div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:0.55rem;font-size:0.84rem;">
        <div style="display:flex;justify-content:space-between;"><span class="text-secondary">Year &amp; Section</span><strong>${rec.gradeLevel} &bull; ${sec ? sec.name : ''}</strong></div>
        <div style="display:flex;justify-content:space-between;"><span class="text-secondary">Subject</span><strong>${sub ? sub.name : ''}</strong></div>
        <div style="display:flex;justify-content:space-between;"><span class="text-secondary">Teacher</span><strong>${tch ? tch.fullName : ''}</strong></div>
        <div style="display:flex;justify-content:space-between;"><span class="text-secondary">Date</span><strong>${window.AppConfig.formatDate(rec.date)}</strong></div>
        <div style="display:flex;justify-content:space-between;"><span class="text-secondary">Recorded Time</span><strong>${timeStr}</strong></div>
        <div style="display:flex;justify-content:space-between;"><span class="text-secondary">Status</span><strong style="text-transform:capitalize;">${rec.status}</strong></div>
      </div>
    `;

    const footer = document.getElementById('recordModalFooter');
    footer.style.gridTemplateColumns = '1fr 1fr';
    footer.innerHTML = `
      <button type="button" id="modalCloseOnlyBtn" class="btn btn--outline">Close</button>
      <button type="button" id="modalSwitchEditBtn" class="btn btn--primary">Edit Status</button>
    `;

    document.getElementById('modalCloseOnlyBtn').onclick = closeModal;
    document.getElementById('modalSwitchEditBtn').onclick = () => openEditModal(rec);
    openModal();
  }

  function openEditModal(rec) {
    const stu = window.DB.students.getById(rec.studentId);
    const sub = window.DB.subjects.getById(rec.subjectId);

    document.getElementById('recordModalTitle').textContent = 'Edit Attendance Status';
    document.getElementById('recordModalBody').innerHTML = `
      <div style="font-size:0.86rem;">
        Update attendance status for <strong>${stu ? stu.fullName : 'Student'}</strong> in <strong>${sub ? sub.name : 'Subject'}</strong> (${window.AppConfig.formatDate(rec.date)}):
      </div>
      <div class="form-group">
        <label class="form-label" for="editRecStatusSelect">Attendance Status</label>
        <select id="editRecStatusSelect" class="form-select">
          <option value="present" ${rec.status === 'present' ? 'selected' : ''}>Present</option>
          <option value="absent" ${rec.status === 'absent' ? 'selected' : ''}>Absent</option>
          <option value="late" ${rec.status === 'late' ? 'selected' : ''}>Late</option>
        </select>
      </div>
    `;

    const footer = document.getElementById('recordModalFooter');
    footer.style.gridTemplateColumns = '1fr 1fr';
    footer.innerHTML = `
      <button type="button" id="modalCancelEditBtn" class="btn btn--outline">Cancel</button>
      <button type="button" id="modalConfirmEditBtn" class="btn btn--primary">Save Changes</button>
    `;

    document.getElementById('modalCancelEditBtn').onclick = closeModal;
    document.getElementById('modalConfirmEditBtn').onclick = async () => {
      const nextStatus = document.getElementById('editRecStatusSelect').value;
      if (nextStatus === rec.status) {
        closeModal();
        return;
      }

      const confirmed = await window.Notify.confirm({
        title: 'Confirm Attendance Update?',
        text: `Change ${stu ? stu.fullName : 'student'}'s status from "${rec.status.toUpperCase()}" to "${nextStatus.toUpperCase()}"?`,
        confirmText: 'Update',
      });

      if (!confirmed) return;

      window.DB.attendanceRecords.update(rec.id, { status: nextStatus });

      // Sync parent session summary counters
      if (rec.sessionId) {
        const sessionRecs = window.DB.attendanceRecords
          .getAll()
          .filter((r) => r.sessionId === rec.sessionId);

        window.DB.attendanceSessions.update(rec.sessionId, {
          presentCount: sessionRecs.filter((r) => r.status === 'present').length,
          absentCount: sessionRecs.filter((r) => r.status === 'absent').length,
          lateCount: sessionRecs.filter((r) => r.status === 'late').length,
          totalStudents: sessionRecs.length,
        });
      }

      window.Notify.success('Attendance Updated', `Status changed to ${nextStatus.toUpperCase()}.`);
      closeModal();
      renderRecords();
    };

    openModal();
  }

  function openModal() {
    const b = document.getElementById('recordModalBackdrop');
    b.classList.add('is-open');
    b.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    const b = document.getElementById('recordModalBackdrop');
    b.classList.remove('is-open');
    b.setAttribute('aria-hidden', 'true');
  }
})(window);