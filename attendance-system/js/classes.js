/**
 * AttendFlow - Class Management Module (Admin)
 * Covers: Grade Levels, Sections, Subjects, Academic Year/Semester,
 * Teacher-Class Schedules, and Student-to-Section Assignment.
 */
(function (window) {
  'use strict';

  let activeTab = 'assignments';
  let currentModalHandler = null;

  document.addEventListener('DOMContentLoaded', () => {
    const session = window.AppLayout.init({
      pageId: 'classes',
      title: 'Classes',
      allowedRoles: ['admin'],
    });
    if (!session) return;

    updateTermMeta();
    renderActiveTab();
    bindGlobalEvents();
    window.AppAnim?.animateEntrance('[data-gsap-fade]');
  });

  function updateTermMeta() {
    const settings = window.DB.settings.get();
    const meta = document.getElementById('termBannerMeta');
    if (meta) {
      meta.textContent = `AY ${settings.academicYear || '2026-2027'} • ${settings.semester || '1st Semester'}`;
    }
  }

  function bindGlobalEvents() {
    const pillTabsEl = document.querySelector('.pill-tabs');
    pillTabsEl?.addEventListener('click', (e) => {
      const tab = e.target.closest('.pill-tab');
      if (!tab || tab.dataset.tab === activeTab) return;

      activeTab = tab.dataset.tab;
      window.AppAnim?.syncCarouselTab(pillTabsEl, activeTab);
      updatePrimaryButton();
      renderActiveTab();
    });

    document.getElementById('classPrimaryActionBtn')?.addEventListener('click', () => {
      if (activeTab === 'assignments') openAssignmentModal();
      else if (activeTab === 'sections') openSectionModal();
      else if (activeTab === 'subjects') openSubjectModal();
      else if (activeTab === 'levels') openGradeLevelModal();
    });

    document.getElementById('closeClassModalBtn')?.addEventListener('click', closeClassModal);
    document.getElementById('cancelClassModalBtn')?.addEventListener('click', closeClassModal);
    document.getElementById('classModalForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (typeof currentModalHandler === 'function') {
        currentModalHandler();
      }
    });
  }

  function updatePrimaryButton() {
    const btn = document.getElementById('classPrimaryActionBtn');
    const labels = {
      assignments: 'Assign Class',
      sections: 'Add Section',
      subjects: 'Add Subject',
      levels: 'Add Grade Level',
    };
    btn.innerHTML = `<i class="ph-bold ph-plus"></i><span>${labels[activeTab] || 'Add'}</span>`;
  }

  function renderActiveTab() {
    const container = document.getElementById('classesTabContent');
    if (!container) return;

    if (activeTab === 'assignments') renderAssignmentsTab(container);
    else if (activeTab === 'sections') renderSectionsTab(container);
    else if (activeTab === 'subjects') renderSubjectsTab(container);
    else if (activeTab === 'levels') renderLevelsTab(container);
  }

  /* ========================================================================
     TAB 1: CLASS SCHEDULES & TEACHER ASSIGNMENTS
     ======================================================================== */
  function renderAssignmentsTab(container) {
    const assignments = window.DB.assignments.getAll();
    const teachers = window.DB.teachers.getAll();
    const sections = window.DB.sections.getAll();
    const subjects = window.DB.subjects.getAll();

    if (!assignments.length) {
      container.innerHTML = `
        <div class="card"><div class="empty-state">
          <div class="empty-state__icon"><i class="ph ph-calendar-check"></i></div>
          <div class="empty-state__title">No Class Schedules Yet</div>
          <p class="empty-state__desc">Assign a teacher, section, and subject to enable swipe attendance.</p>
        </div></div>`;
      return;
    }

    container.innerHTML = `
      <div class="entity-grid">
        ${assignments
          .map((cls) => {
            const tch = teachers.find((t) => t.id === cls.teacherId);
            const sec = sections.find((s) => s.id === cls.sectionId);
            const sub = subjects.find((s) => s.id === cls.subjectId);

            return `
              <article class="entity-card">
                <div class="entity-card__head">
                  <div style="min-width:0;">
                    <div class="entity-card__name truncate">${sub ? sub.name : 'Subject'}</div>
                    <div class="entity-card__sub">${cls.gradeLevel} &bull; ${sec ? sec.name : 'Section'}</div>
                  </div>
                  <span class="badge badge--primary">${sub ? sub.code : ''}</span>
                </div>

                <div style="font-size:0.78rem;color:var(--color-text-secondary);display:flex;flex-direction:column;gap:0.25rem;">
                  <div><i class="ph ph-chalkboard-teacher"></i> <strong>Teacher:</strong> ${tch ? tch.fullName : 'Unassigned'}</div>
                  <div><i class="ph ph-clock"></i> <strong>Schedule:</strong> ${cls.schedule || 'TBA'}</div>
                  <div><i class="ph ph-calendar"></i> <strong>Term:</strong> ${cls.academicYear || '2026-2027'} (${cls.semester || '1st Semester'})</div>
                </div>

                <div class="entity-card__actions">
                  <button type="button" class="btn btn--outline" onclick="window._ClassesMod.editAssignment('${cls.id}')">
                    <i class="ph ph-pencil-simple"></i><span>Edit</span>
                  </button>
                  <button type="button" class="btn btn--ghost text-absent" onclick="window._ClassesMod.deleteAssignment('${cls.id}')">
                    <i class="ph ph-trash"></i><span>Remove</span>
                  </button>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function openAssignmentModal(existing = null) {
    const teachers = window.DB.teachers.getAll();
    const sections = window.DB.sections.getAll();
    const subjects = window.DB.subjects.getAll();
    const settings = window.DB.settings.get();

    document.getElementById('classModalTitle').textContent = existing ? 'Edit Class Assignment' : 'Assign Teacher & Schedule';
    document.getElementById('classModalBody').innerHTML = `
      <div class="form-group">
        <label class="form-label" for="clsTeacher">Teacher</label>
        <select id="clsTeacher" class="form-select" required>
          ${teachers.map((t) => `<option value="${t.id}">${t.fullName}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" for="clsSection">Section</label>
        <select id="clsSection" class="form-select" required>
          ${sections.map((s) => `<option value="${s.id}">${s.gradeLevel} — ${s.name}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" for="clsSubject">Subject</label>
        <select id="clsSubject" class="form-select" required>
          ${subjects.map((s) => `<option value="${s.id}">${s.code} — ${s.name}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" for="clsSchedule">Class Schedule</label>
        <input type="text" id="clsSchedule" class="form-input" placeholder="e.g. MWF 08:00 AM - 09:00 AM" value="${existing?.schedule || ''}" required />
      </div>
    `;

    if (existing) {
      document.getElementById('clsTeacher').value = existing.teacherId;
      document.getElementById('clsSection').value = existing.sectionId;
      document.getElementById('clsSubject').value = existing.subjectId;
    }

    currentModalHandler = () => {
      const teacherId = document.getElementById('clsTeacher').value;
      const sectionId = document.getElementById('clsSection').value;
      const subjectId = document.getElementById('clsSubject').value;
      const schedule = document.getElementById('clsSchedule').value.trim();
      const sec = window.DB.sections.getById(sectionId);

      const payload = {
        teacherId,
        sectionId,
        subjectId,
        gradeLevel: sec ? sec.gradeLevel : 'Grade 11',
        schedule,
        academicYear: settings.academicYear || '2026-2027',
        semester: settings.semester || '1st Semester',
      };

      if (existing) {
        window.DB.assignments.update(existing.id, payload);
        window.Notify.success('Schedule Updated', 'Class assignment has been updated.');
      } else {
        window.DB.assignments.create(payload);
        window.Notify.success('Class Assigned', 'New class schedule created.');
      }
      closeClassModal();
      renderActiveTab();
    };

    openClassModal();
  }

  /* ========================================================================
     TAB 2: SECTIONS & STUDENT-TO-SECTION ASSIGNMENT
     ======================================================================== */
  function renderSectionsTab(container) {
    const sections = window.DB.sections.getAll();
    const teachers = window.DB.teachers.getAll();
    const students = window.DB.students.getAll().filter((s) => s.status !== 'archived');

    container.innerHTML = `
      <div class="entity-grid">
        ${sections
          .map((sec) => {
            const adviser = teachers.find((t) => t.id === sec.adviserId);
            const rosterCount = students.filter((st) => st.sectionId === sec.id).length;

            return `
              <article class="entity-card">
                <div class="entity-card__head">
                  <div style="min-width:0;">
                    <div class="entity-card__name truncate">${sec.name}</div>
                    <div class="entity-card__sub">${sec.gradeLevel} &bull; ${sec.room || 'Room TBA'}</div>
                  </div>
                  <span class="badge badge--present">${rosterCount} Students</span>
                </div>

                <div style="font-size:0.78rem;color:var(--color-text-secondary);">
                  <strong>Adviser:</strong> ${adviser ? adviser.fullName : 'None assigned'}
                </div>

                <div class="entity-card__actions">
                  <button type="button" class="btn btn--primary" onclick="window._ClassesMod.assignStudents('${sec.id}')">
                    <i class="ph ph-users-three"></i><span>Assign Students</span>
                  </button>
                  <button type="button" class="btn btn--outline" onclick="window._ClassesMod.editSection('${sec.id}')">
                    <i class="ph ph-pencil-simple"></i><span>Edit</span>
                  </button>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function openSectionModal(existing = null) {
    const grades = window.DB.gradeLevels.getAll();
    const teachers = window.DB.teachers.getAll();

    document.getElementById('classModalTitle').textContent = existing ? 'Edit Section' : 'Add Section';
    document.getElementById('classModalBody').innerHTML = `
      <div class="form-group">
        <label class="form-label" for="secName">Section Name</label>
        <input type="text" id="secName" class="form-input" placeholder="e.g. STEM 11-C" value="${existing?.name || ''}" required />
      </div>
      <div class="form-grid-2">
        <div class="form-group">
          <label class="form-label" for="secGrade">Grade Level</label>
          <select id="secGrade" class="form-select" required>
            ${grades.map((g) => `<option value="${g.name}">${g.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="secRoom">Room</label>
          <input type="text" id="secRoom" class="form-input" placeholder="Room 208" value="${existing?.room || ''}" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label" for="secAdviser">Class Adviser</label>
        <select id="secAdviser" class="form-select">
          <option value="">None</option>
          ${teachers.map((t) => `<option value="${t.id}">${t.fullName}</option>`).join('')}
        </select>
      </div>
    `;

    if (existing) {
      document.getElementById('secGrade').value = existing.gradeLevel;
      document.getElementById('secAdviser').value = existing.adviserId || '';
    }

    currentModalHandler = () => {
      const name = document.getElementById('secName').value.trim();
      const gradeLevel = document.getElementById('secGrade').value;
      const room = document.getElementById('secRoom').value.trim();
      const adviserId = document.getElementById('secAdviser').value;

      if (!name) return;

      if (existing) {
        window.DB.sections.update(existing.id, { name, gradeLevel, room, adviserId });
        window.Notify.success('Section Updated', name);
      } else {
        window.DB.sections.create({ name, gradeLevel, room, adviserId, status: 'active' });
        window.Notify.success('Section Added', name);
      }
      closeClassModal();
      renderActiveTab();
    };

    openClassModal();
  }

  function openStudentToSectionModal(sectionId) {
    const section = window.DB.sections.getById(sectionId);
    if (!section) return;

    const students = window.DB.students
      .getAll()
      .filter((s) => s.status !== 'archived')
      .sort((a, b) => a.fullName.localeCompare(b.fullName));

    document.getElementById('classModalTitle').textContent = `Assign Students to ${section.name}`;
    document.getElementById('classModalBody').innerHTML = `
      <p class="text-secondary" style="font-size:0.8rem;">
        Checked students will be assigned to <strong>${section.name} (${section.gradeLevel})</strong>.
      </p>
      <div class="chip-select-list" style="max-height:320px;">
        ${students
          .map(
            (st) => `
            <label class="chip-check-item">
              <input type="checkbox" name="secStudents" value="${st.id}" ${st.sectionId === sectionId ? 'checked' : ''} />
              <img src="${st.avatar}" alt="${st.fullName}" class="avatar avatar--sm" />
              <div style="min-width:0;flex:1;">
                <div class="truncate" style="font-weight:600;">${st.fullName}</div>
                <div style="font-size:0.7rem;color:var(--color-text-secondary);">ID: ${st.studentId}</div>
              </div>
            </label>`
          )
          .join('')}
      </div>
    `;

    currentModalHandler = () => {
      const checkedIds = [...document.querySelectorAll('input[name="secStudents"]:checked')].map((el) => el.value);
      students.forEach((st) => {
        if (checkedIds.includes(st.id)) {
          window.DB.students.update(st.id, {
            sectionId: section.id,
            gradeLevel: section.gradeLevel,
          });
        } else if (st.sectionId === section.id) {
          window.DB.students.update(st.id, { sectionId: '' });
        }
      });
      window.Notify.success('Roster Updated', `${checkedIds.length} students assigned to ${section.name}.`);
      closeClassModal();
      renderActiveTab();
    };

    openClassModal();
  }

  /* ========================================================================
     TAB 3: SUBJECTS MANAGEMENT
     ======================================================================== */
  function renderSubjectsTab(container) {
    const subjects = window.DB.subjects.getAll();

    container.innerHTML = `
      <div class="entity-grid">
        ${subjects
          .map(
            (sub) => `
            <article class="entity-card">
              <div class="entity-card__head">
                <div style="min-width:0;">
                  <div class="entity-card__name truncate">${sub.name}</div>
                  <div class="entity-card__sub">${sub.code} &bull; ${sub.gradeLevel}</div>
                </div>
                <span class="badge badge--neutral">${sub.code}</span>
              </div>
              <div class="entity-card__actions">
                <button type="button" class="btn btn--outline" onclick="window._ClassesMod.editSubject('${sub.id}')">
                  <i class="ph ph-pencil-simple"></i><span>Edit</span>
                </button>
                <button type="button" class="btn btn--ghost text-absent" onclick="window._ClassesMod.deleteSubject('${sub.id}')">
                  <i class="ph ph-trash"></i><span>Delete</span>
                </button>
              </div>
            </article>`
          )
          .join('')}
      </div>
    `;
  }

  function openSubjectModal(existing = null) {
    const grades = window.DB.gradeLevels.getAll();
    document.getElementById('classModalTitle').textContent = existing ? 'Edit Subject' : 'Add Subject';
    document.getElementById('classModalBody').innerHTML = `
      <div class="form-group">
        <label class="form-label" for="subCode">Subject Code</label>
        <input type="text" id="subCode" class="form-input" placeholder="e.g. MATH-112" value="${existing?.code || ''}" required />
      </div>
      <div class="form-group">
        <label class="form-label" for="subName">Subject Name</label>
        <input type="text" id="subName" class="form-input" placeholder="e.g. General Mathematics" value="${existing?.name || ''}" required />
      </div>
      <div class="form-group">
        <label class="form-label" for="subGrade">Grade Level</label>
        <select id="subGrade" class="form-select">
          ${grades.map((g) => `<option value="${g.name}">${g.name}</option>`).join('')}
        </select>
      </div>
    `;

    if (existing) document.getElementById('subGrade').value = existing.gradeLevel;

    currentModalHandler = () => {
      const code = document.getElementById('subCode').value.trim().toUpperCase();
      const name = document.getElementById('subName').value.trim();
      const gradeLevel = document.getElementById('subGrade').value;
      if (!code || !name) return;

      if (existing) {
        window.DB.subjects.update(existing.id, { code, name, gradeLevel });
        window.Notify.success('Subject Updated', name);
      } else {
        window.DB.subjects.create({ code, name, gradeLevel });
        window.Notify.success('Subject Created', name);
      }
      closeClassModal();
      renderActiveTab();
    };

    openClassModal();
  }

  /* ========================================================================
     TAB 4: GRADE LEVELS & ACADEMIC TERM
     ======================================================================== */
  function renderLevelsTab(container) {
    const grades = window.DB.gradeLevels.getAll();
    const settings = window.DB.settings.get();

    container.innerHTML = `
      <div class="grid-2">
        <section class="card">
          <div class="card__header">
            <div>
              <h3 class="card__title">Academic Year &amp; Semester</h3>
              <p class="card__subtitle">Applies to new class schedules and reports</p>
            </div>
          </div>
          <form id="termSettingsForm" class="card__body" style="display:flex;flex-direction:column;gap:0.9rem;">
            <div class="form-group">
              <label class="form-label" for="termYear">Academic Year</label>
              <input type="text" id="termYear" class="form-input" value="${settings.academicYear || '2026-2027'}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="termSemester">Semester</label>
              <select id="termSemester" class="form-select">
                <option value="1st Semester" ${settings.semester === '1st Semester' ? 'selected' : ''}>1st Semester</option>
                <option value="2nd Semester" ${settings.semester === '2nd Semester' ? 'selected' : ''}>2nd Semester</option>
                <option value="Summer Term" ${settings.semester === 'Summer Term' ? 'selected' : ''}>Summer Term</option>
              </select>
            </div>
            <button type="submit" class="btn btn--primary">Update Academic Term</button>
          </form>
        </section>

        <section class="card">
          <div class="card__header">
            <div>
              <h3 class="card__title">Grade / Year Levels</h3>
              <p class="card__subtitle">Active year levels in the school</p>
            </div>
          </div>
          <div class="card__body" style="display:flex;flex-direction:column;gap:0.55rem;">
            ${grades
              .map(
                (g) => `
                <div style="display:flex;align-items:center;justify-content:space-between;padding:0.7rem 0.85rem;border:1px solid var(--color-border-light);border-radius:var(--radius-md);">
                  <span style="font-weight:600;font-size:0.88rem;">${g.name}</span>
                  <button type="button" class="btn btn--ghost btn--sm text-absent" onclick="window._ClassesMod.deleteGrade('${g.id}')">
                    <i class="ph ph-trash"></i>
                  </button>
                </div>`
              )
              .join('')}
          </div>
        </section>
      </div>
    `;

    document.getElementById('termSettingsForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const academicYear = document.getElementById('termYear').value.trim();
      const semester = document.getElementById('termSemester').value;
      window.DB.settings.update({ academicYear, semester });
      updateTermMeta();
      window.Notify.success('Academic Term Saved', `${academicYear} • ${semester}`);
    });
  }

  function openGradeLevelModal() {
    document.getElementById('classModalTitle').textContent = 'Add Grade / Year Level';
    document.getElementById('classModalBody').innerHTML = `
      <div class="form-group">
        <label class="form-label" for="grdName">Grade / Year Level Name</label>
        <input type="text" id="grdName" class="form-input" placeholder="e.g. Grade 10 or 1st Year College" required />
      </div>
    `;
    currentModalHandler = () => {
      const name = document.getElementById('grdName').value.trim();
      if (!name) return;
      window.DB.gradeLevels.create({ name });
      window.Notify.success('Grade Level Added', name);
      closeClassModal();
      renderActiveTab();
    };
    openClassModal();
  }

  function openClassModal() {
    const backdrop = document.getElementById('classModalBackdrop');
    backdrop.classList.add('is-open');
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function closeClassModal() {
    const backdrop = document.getElementById('classModalBackdrop');
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  window._ClassesMod = {
    editAssignment: (id) => {
      const item = window.DB.assignments.getById(id);
      if (item) openAssignmentModal(item);
    },
    deleteAssignment: async (id) => {
      const ok = await window.Notify.confirm({
        title: 'Remove Class Schedule?',
        text: 'Teachers will no longer see this assignment in Swipe Attendance.',
        confirmText: 'Remove',
        danger: true,
      });
      if (ok) {
        window.DB.assignments.remove(id);
        window.Notify.success('Schedule Removed');
        renderActiveTab();
      }
    },
    editSection: (id) => {
      const item = window.DB.sections.getById(id);
      if (item) openSectionModal(item);
    },
    assignStudents: (id) => openStudentToSectionModal(id),
    editSubject: (id) => {
      const item = window.DB.subjects.getById(id);
      if (item) openSubjectModal(item);
    },
    deleteSubject: async (id) => {
      const ok = await window.Notify.confirm({
        title: 'Delete Subject?',
        text: 'This removes the subject from the catalog.',
        confirmText: 'Delete',
        danger: true,
      });
      if (ok) {
        window.DB.subjects.remove(id);
        window.Notify.success('Subject Deleted');
        renderActiveTab();
      }
    },
    deleteGrade: async (id) => {
      const ok = await window.Notify.confirm({
        title: 'Remove Grade Level?',
        text: 'Are you sure you want to delete this grade level?',
        confirmText: 'Delete',
        danger: true,
      });
      if (ok) {
        window.DB.gradeLevels.remove(id);
        window.Notify.success('Grade Level Removed');
        renderActiveTab();
      }
    },
  };
})(window);