/**
 * AttendFlow - Student Management Module (Admin)
 */
(function (window) {
  'use strict';

  let uploadedAvatarData = '';

  document.addEventListener('DOMContentLoaded', () => {
    const session = window.AppLayout.init({
      pageId: 'students',
      title: 'Students',
      allowedRoles: ['admin'],
    });
    if (!session) return;

    populateFilterDropdowns();
    renderStudents();
    bindEvents();
    window.AppAnim?.animateEntrance('[data-gsap-fade]');
  });

  function populateFilterDropdowns() {
    const grades = window.DB.gradeLevels.getAll();
    const sections = window.DB.sections.getAll();

    const filterGrade = document.getElementById('filterGradeSelect');
    const filterSection = document.getElementById('filterSectionSelect');

    filterGrade.innerHTML = '<option value="">All Grade Levels</option>';
    grades.forEach((g) => {
      filterGrade.innerHTML += `<option value="${g.name}">${g.name}</option>`;
    });

    filterSection.innerHTML = '<option value="">All Sections</option>';
    sections.forEach((s) => {
      filterSection.innerHTML += `<option value="${s.id}">${s.name}</option>`;
    });
  }

  function renderStudents() {
    const grid = document.getElementById('studentsGrid');
    const countMeta = document.getElementById('studentCountMeta');
    const search = document.getElementById('studentSearchInput').value.trim().toLowerCase();
    const gradeFilter = document.getElementById('filterGradeSelect').value;
    const sectionFilter = document.getElementById('filterSectionSelect').value;
    const statusFilter = document.getElementById('filterStatusSelect').value;

    const allStudents = window.DB.students.getAll();
    const sections = window.DB.sections.getAll();
    const records = window.DB.attendanceRecords.getAll();

    const filtered = allStudents.filter((st) => {
      const matchSearch =
        !search ||
        st.fullName.toLowerCase().includes(search) ||
        st.studentId.toLowerCase().includes(search);
      const matchGrade = !gradeFilter || st.gradeLevel === gradeFilter;
      const matchSection = !sectionFilter || st.sectionId === sectionFilter;
      const matchStatus = statusFilter === 'all' || st.status === statusFilter;
      return matchSearch && matchGrade && matchSection && matchStatus;
    });

    countMeta.textContent = `Showing ${filtered.length} of ${allStudents.length} registered students`;

    if (!filtered.length) {
      grid.innerHTML = `
        <div class="card" style="grid-column: 1 / -1;">
          <div class="empty-state">
            <div class="empty-state__icon"><i class="ph ph-student"></i></div>
            <div class="empty-state__title">No Students Match Filters</div>
            <p class="empty-state__desc">Try adjusting your search or register a new student.</p>
          </div>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered
      .map((st) => {
        const sec = sections.find((s) => s.id === st.sectionId);
        const stRecs = records.filter((r) => r.studentId === st.id);
        const attended = stRecs.filter((r) => r.status === 'present' || r.status === 'late').length;
        const rate = stRecs.length ? Math.round((attended / stRecs.length) * 100) + '%' : 'No logs';
        const isArchived = st.status === 'archived';

        return `
          <article class="entity-card">
            <div class="entity-card__head">
              <div class="entity-card__identity">
                <img src="${st.avatar}" alt="${st.fullName}" class="avatar" />
                <div class="entity-card__info">
                  <div class="entity-card__name truncate">${st.fullName}</div>
                  <div class="entity-card__sub">ID: ${st.studentId} &bull; ${st.gender}</div>
                </div>
              </div>
              <span class="badge ${isArchived ? 'badge--absent' : 'badge--present'}">
                ${isArchived ? 'Archived' : 'Active'}
              </span>
            </div>

            <div class="entity-card__meta">
              <span class="badge badge--neutral">${st.gradeLevel}</span>
              <span class="badge badge--primary">${sec ? sec.name : 'Unassigned'}</span>
              <span class="badge badge--neutral">Rate: ${rate}</span>
            </div>

            <div class="entity-card__actions">
              <button type="button" class="btn btn--outline btn-history" data-id="${st.id}">
                <i class="ph ph-clock-counter-clockwise"></i>
                <span>History</span>
              </button>
              <button type="button" class="btn btn--outline btn-edit" data-id="${st.id}">
                <i class="ph ph-pencil-simple"></i>
                <span>Edit</span>
              </button>
              <button type="button" class="btn ${isArchived ? 'btn--secondary' : 'btn--ghost'} btn-archive" data-id="${st.id}">
                <i class="ph ${isArchived ? 'ph-arrow-counter-clockwise' : 'ph-archive'}"></i>
                <span>${isArchived ? 'Restore' : 'Archive'}</span>
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function bindEvents() {
    ['studentSearchInput', 'filterGradeSelect', 'filterSectionSelect', 'filterStatusSelect'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderStudents);
      document.getElementById(id)?.addEventListener('change', renderStudents);
    });

    document.getElementById('openAddStudentBtn')?.addEventListener('click', () => openStudentModal(null));
    document.getElementById('closeStudentModalBtn')?.addEventListener('click', closeStudentModal);
    document.getElementById('cancelStudentModalBtn')?.addEventListener('click', closeStudentModal);

    document.getElementById('closeHistoryModalBtn')?.addEventListener('click', closeHistoryModal);
    document.getElementById('doneHistoryModalBtn')?.addEventListener('click', closeHistoryModal);

    document.getElementById('stuGradeLevel')?.addEventListener('change', (e) => {
      populateModalSections(e.target.value);
    });

    document.getElementById('stuFullName')?.addEventListener('input', (e) => {
      if (!uploadedAvatarData && !document.getElementById('stuEditId').value) {
        document.getElementById('stuAvatarPreview').src = window.AppConfig.createAvatarSVG(
          e.target.value || 'Student',
          'auto'
        );
      }
    });

    // Profile Picture Upload (compressed to lightweight Data URL for localStorage)
    document.getElementById('stuAvatarInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      compressImageFile(file, 220, (dataUrl) => {
        uploadedAvatarData = dataUrl;
        document.getElementById('stuAvatarPreview').src = dataUrl;
      });
    });

    document.getElementById('studentForm')?.addEventListener('submit', handleStudentSubmit);

    document.getElementById('studentsGrid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-id]');
      if (!btn) return;
      const id = btn.dataset.id;

      if (btn.classList.contains('btn-edit')) {
        const stu = window.DB.students.getById(id);
        if (stu) openStudentModal(stu);
      } else if (btn.classList.contains('btn-archive')) {
        handleArchiveToggle(id);
      } else if (btn.classList.contains('btn-history')) {
        openHistoryModal(id);
      }
    });
  }

  function populateModalGrades(selectedGrade = '') {
    const grades = window.DB.gradeLevels.getAll();
    const select = document.getElementById('stuGradeLevel');
    select.innerHTML = grades
      .map((g) => `<option value="${g.name}">${g.name}</option>`)
      .join('');
    if (selectedGrade) select.value = selectedGrade;
  }

  function populateModalSections(gradeLevel, selectedSectionId = '') {
    const sections = window.DB.sections.getAll().filter((s) => !gradeLevel || s.gradeLevel === gradeLevel);
    const select = document.getElementById('stuSection');
    select.innerHTML = sections.length
      ? sections.map((s) => `<option value="${s.id}">${s.name}</option>`).join('')
      : '<option value="">No sections available</option>';
    if (selectedSectionId) select.value = selectedSectionId;
  }

  function openStudentModal(student) {
    uploadedAvatarData = '';
    const backdrop = document.getElementById('studentModalBackdrop');
    const title = document.getElementById('studentModalTitle');
    const editId = document.getElementById('stuEditId');
    const idInput = document.getElementById('stuIdNumber');
    const nameInput = document.getElementById('stuFullName');
    const genderInput = document.getElementById('stuGender');
    const statusInput = document.getElementById('stuStatus');
    const preview = document.getElementById('stuAvatarPreview');
    document.getElementById('stuAvatarInput').value = '';

    if (student) {
      title.textContent = 'Edit Student Information';
      editId.value = student.id;
      idInput.value = student.studentId;
      nameInput.value = student.fullName;
      genderInput.value = student.gender;
      statusInput.value = student.status || 'active';
      populateModalGrades(student.gradeLevel);
      populateModalSections(student.gradeLevel, student.sectionId);
      preview.src = student.avatar;
      uploadedAvatarData = student.avatar;
    } else {
      title.textContent = 'Register New Student';
      editId.value = '';
      idInput.value = `2026-${Math.floor(1300 + Math.random() * 800)}`;
      nameInput.value = '';
      genderInput.value = 'Female';
      statusInput.value = 'active';
      populateModalGrades();
      const firstGrade = document.getElementById('stuGradeLevel').value;
      populateModalSections(firstGrade);
      preview.src = window.AppConfig.createAvatarSVG('New Student', 'auto');
    }

    backdrop.classList.add('is-open');
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function closeStudentModal() {
    const backdrop = document.getElementById('studentModalBackdrop');
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  function handleStudentSubmit(e) {
    e.preventDefault();
    const editId = document.getElementById('stuEditId').value;
    const studentId = document.getElementById('stuIdNumber').value.trim();
    const fullName = document.getElementById('stuFullName').value.trim();
    const gender = document.getElementById('stuGender').value;
    const gradeLevel = document.getElementById('stuGradeLevel').value;
    const sectionId = document.getElementById('stuSection').value;
    const status = document.getElementById('stuStatus').value;

    if (!studentId || !fullName || !sectionId) {
      window.Notify.error('Incomplete Form', 'Please fill out Student ID, Name, and Section.');
      return;
    }

    const duplicateId = window.DB.students
      .getAll()
      .find((s) => s.studentId.toLowerCase() === studentId.toLowerCase() && s.id !== editId);
    if (duplicateId) {
      window.Notify.error('Duplicate Student ID', `Student ID "${studentId}" is already assigned.`);
      return;
    }

    const avatar = uploadedAvatarData || window.AppConfig.createAvatarSVG(fullName, 'auto');

    if (editId) {
      window.DB.students.update(editId, {
        studentId,
        fullName,
        gender,
        gradeLevel,
        sectionId,
        status,
        avatar,
      });
      window.Notify.success('Student Updated', `${fullName} has been updated.`);
    } else {
      window.DB.students.create({
        studentId,
        fullName,
        gender,
        gradeLevel,
        sectionId,
        status,
        avatar,
      });
      window.Notify.success('Student Registered', `${fullName} added to roster.`);
    }

    closeStudentModal();
    renderStudents();
  }

  async function handleArchiveToggle(id) {
    const stu = window.DB.students.getById(id);
    if (!stu) return;
    const willArchive = stu.status !== 'archived';

    const ok = await window.Notify.confirm({
      title: willArchive ? 'Archive Student?' : 'Restore Student?',
      text: willArchive
        ? `${stu.fullName} will be hidden from active swipe attendance rosters.`
        : `${stu.fullName} will be restored to active attendance rosters.`,
      confirmText: willArchive ? 'Archive' : 'Restore',
      danger: willArchive,
    });

    if (!ok) return;

    window.DB.students.update(id, { status: willArchive ? 'archived' : 'active' });
    window.Notify.success(
      willArchive ? 'Student Archived' : 'Student Restored',
      stu.fullName
    );
    renderStudents();
  }

  function openHistoryModal(studentId) {
    const stu = window.DB.students.getById(studentId);
    if (!stu) return;

    const sections = window.DB.sections.getAll();
    const subjects = window.DB.subjects.getAll();
    const sec = sections.find((s) => s.id === stu.sectionId);

    const records = window.DB.attendanceRecords
      .getAll()
      .filter((r) => r.studentId === stu.id)
      .sort((a, b) => new Date(b.timestamp || b.date) - new Date(a.timestamp || a.date));

    const present = records.filter((r) => r.status === 'present').length;
    const absent = records.filter((r) => r.status === 'absent').length;
    const late = records.filter((r) => r.status === 'late').length;
    const rate = records.length ? Math.round(((present + late) / records.length) * 100) : 0;

    const body = document.getElementById('historyModalBody');
    document.getElementById('historyModalTitle').textContent = 'Student Attendance History';

    const rowsHtml = records.length
      ? records
          .map((r) => {
            const sub = subjects.find((s) => s.id === r.subjectId);
            const badgeCls =
              r.status === 'present'
                ? 'badge--present'
                : r.status === 'late'
                ? 'badge--late'
                : 'badge--absent';
            return `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.65rem 0.75rem;border:1px solid var(--color-border-light);border-radius:var(--radius-md);">
                <div style="min-width:0;">
                  <div style="font-size:0.84rem;font-weight:600;" class="truncate">${sub ? sub.name : 'Subject'}</div>
                  <div style="font-size:0.74rem;color:var(--color-text-secondary);">${window.AppConfig.formatDate(r.date)}</div>
                </div>
                <span class="badge ${badgeCls}" style="text-transform:capitalize;">${r.status}</span>
              </div>
            `;
          })
          .join('')
      : `<div class="empty-state" style="padding:1.5rem 0.5rem;">
           <div class="empty-state__title">No Attendance Records</div>
           <p class="empty-state__desc">No attendance sessions have been recorded for this student yet.</p>
         </div>`;

    body.innerHTML = `
      <div style="display:flex;align-items:center;gap:0.75rem;padding-bottom:0.75rem;border-bottom:1px solid var(--color-border-light);">
        <img src="${stu.avatar}" alt="${stu.fullName}" class="avatar avatar--lg" />
        <div style="min-width:0;">
          <div style="font-weight:700;font-size:1rem;" class="truncate">${stu.fullName}</div>
          <div style="font-size:0.78rem;color:var(--color-text-secondary);">ID: ${stu.studentId} &bull; ${stu.gradeLevel} - ${sec ? sec.name : ''}</div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0.45rem;text-align:center;">
        <div style="background:var(--color-surface-muted);padding:0.55rem 0.25rem;border-radius:var(--radius-md);">
          <div style="font-weight:700;color:var(--color-present);">${present}</div>
          <div style="font-size:0.68rem;color:var(--color-text-secondary);">Present</div>
        </div>
        <div style="background:var(--color-surface-muted);padding:0.55rem 0.25rem;border-radius:var(--radius-md);">
          <div style="font-weight:700;color:var(--color-absent);">${absent}</div>
          <div style="font-size:0.68rem;color:var(--color-text-secondary);">Absent</div>
        </div>
        <div style="background:var(--color-surface-muted);padding:0.55rem 0.25rem;border-radius:var(--radius-md);">
          <div style="font-weight:700;color:var(--color-late);">${late}</div>
          <div style="font-size:0.68rem;color:var(--color-text-secondary);">Late</div>
        </div>
        <div style="background:var(--color-surface-muted);padding:0.55rem 0.25rem;border-radius:var(--radius-md);">
          <div style="font-weight:700;">${rate}%</div>
          <div style="font-size:0.68rem;color:var(--color-text-secondary);">Rate</div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:0.5rem;">${rowsHtml}</div>
    `;

    const backdrop = document.getElementById('historyModalBackdrop');
    backdrop.classList.add('is-open');
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function closeHistoryModal() {
    const backdrop = document.getElementById('historyModalBackdrop');
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  function compressImageFile(file, maxSize, callback) {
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
        callback(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }
})(window);// Student management module
