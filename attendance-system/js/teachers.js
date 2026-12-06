/**
 * AttendFlow - Teacher Management Module (Admin)
 */
(function (window) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const session = window.AppLayout.init({
      pageId: 'teachers',
      title: 'Teachers',
      allowedRoles: ['admin'],
    });
    if (!session) return;

    populateDepartmentFilter();
    renderTeachers();
    bindEvents();
    window.AppAnim?.animateEntrance('[data-gsap-fade]');
  });

  function populateDepartmentFilter() {
    const teachers = window.DB.teachers.getAll();
    const depts = [...new Set(teachers.map((t) => t.department).filter(Boolean))];
    const select = document.getElementById('teacherDeptFilter');
    select.innerHTML = '<option value="">All Departments</option>';
    depts.forEach((d) => {
      select.innerHTML += `<option value="${d}">${d}</option>`;
    });
  }

  function renderTeachers() {
    const grid = document.getElementById('teachersGrid');
    const meta = document.getElementById('teacherCountMeta');
    const search = document.getElementById('teacherSearchInput').value.trim().toLowerCase();
    const dept = document.getElementById('teacherDeptFilter').value;
    const status = document.getElementById('teacherStatusFilter').value;

    const teachers = window.DB.teachers.getAll();
    const subjects = window.DB.subjects.getAll();
    const sections = window.DB.sections.getAll();

    const filtered = teachers.filter((t) => {
      const matchSearch =
        !search ||
        t.fullName.toLowerCase().includes(search) ||
        t.email.toLowerCase().includes(search) ||
        t.employeeId.toLowerCase().includes(search);
      const matchDept = !dept || t.department === dept;
      const matchStatus = status === 'all' || t.status === status;
      return matchSearch && matchDept && matchStatus;
    });

    meta.textContent = `Showing ${filtered.length} of ${teachers.length} faculty members`;

    if (!filtered.length) {
      grid.innerHTML = `
        <div class="card" style="grid-column: 1 / -1;">
          <div class="empty-state">
            <div class="empty-state__icon"><i class="ph ph-chalkboard-teacher"></i></div>
            <div class="empty-state__title">No Teachers Found</div>
            <p class="empty-state__desc">Adjust your filters or add a new teacher account.</p>
          </div>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered
      .map((t) => {
        const isActive = t.status === 'active';
        const subNames = (t.subjectIds || [])
          .map((sid) => subjects.find((s) => s.id === sid)?.name)
          .filter(Boolean);
        const secNames = (t.sectionIds || [])
          .map((sid) => sections.find((s) => s.id === sid)?.name)
          .filter(Boolean);

        return `
          <article class="entity-card">
            <div class="entity-card__head">
              <div class="entity-card__identity">
                <img src="${t.avatar}" alt="${t.fullName}" class="avatar" />
                <div class="entity-card__info">
                  <div class="entity-card__name truncate">${t.fullName}</div>
                  <div class="entity-card__sub truncate">${t.email}</div>
                  <div class="entity-card__sub">${t.employeeId} &bull; ${t.department}</div>
                </div>
              </div>
              <span class="badge ${isActive ? 'badge--present' : 'badge--absent'}">
                ${isActive ? 'Active' : 'Inactive'}
              </span>
            </div>

            <div class="entity-card__meta">
              <span class="badge badge--primary">${subNames.length} Subject${subNames.length === 1 ? '' : 's'}</span>
              <span class="badge badge--neutral">${secNames.length} Section${secNames.length === 1 ? '' : 's'}</span>
            </div>

            <div style="font-size:0.75rem;color:var(--color-text-secondary);line-height:1.45;">
              <div><strong>Subjects:</strong> ${subNames.length ? subNames.join(', ') : 'None assigned'}</div>
              <div><strong>Sections:</strong> ${secNames.length ? secNames.join(', ') : 'None assigned'}</div>
            </div>

            <div class="entity-card__actions">
              <button type="button" class="btn btn--outline btn-edit-tch" data-id="${t.id}">
                <i class="ph ph-pencil-simple"></i>
                <span>Edit &amp; Assign</span>
              </button>
              <button type="button" class="btn ${isActive ? 'btn--ghost' : 'btn--secondary'} btn-toggle-tch" data-id="${t.id}">
                <i class="ph ${isActive ? 'ph-user-minus' : 'ph-user-check'}"></i>
                <span>${isActive ? 'Deactivate' : 'Activate'}</span>
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function bindEvents() {
    ['teacherSearchInput', 'teacherDeptFilter', 'teacherStatusFilter'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderTeachers);
      document.getElementById(id)?.addEventListener('change', renderTeachers);
    });

    document.getElementById('openAddTeacherBtn')?.addEventListener('click', () => openTeacherModal(null));
    document.getElementById('closeTeacherModalBtn')?.addEventListener('click', closeTeacherModal);
    document.getElementById('cancelTeacherModalBtn')?.addEventListener('click', closeTeacherModal);
    document.getElementById('teacherForm')?.addEventListener('submit', handleTeacherSubmit);

    document.getElementById('teachersGrid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-id]');
      if (!btn) return;
      const id = btn.dataset.id;

      if (btn.classList.contains('btn-edit-tch')) {
        const tch = window.DB.teachers.getById(id);
        if (tch) openTeacherModal(tch);
      } else if (btn.classList.contains('btn-toggle-tch')) {
        toggleTeacherAccount(id);
      }
    });
  }

  function openTeacherModal(teacher) {
    const backdrop = document.getElementById('teacherModalBackdrop');
    const title = document.getElementById('teacherModalTitle');
    const editId = document.getElementById('tchEditId');
    const empId = document.getElementById('tchEmployeeId');
    const dept = document.getElementById('tchDepartment');
    const name = document.getElementById('tchFullName');
    const email = document.getElementById('tchEmail');
    const password = document.getElementById('tchPassword');

    const subjects = window.DB.subjects.getAll();
    const sections = window.DB.sections.getAll();

    const selectedSubjects = teacher?.subjectIds || [];
    const selectedSections = teacher?.sectionIds || [];

    document.getElementById('tchSubjectsCheckList').innerHTML = subjects
      .map(
        (s) => `
        <label class="chip-check-item">
          <input type="checkbox" name="tchSubjects" value="${s.id}" ${selectedSubjects.includes(s.id) ? 'checked' : ''} />
          <span class="truncate">${s.name}</span>
        </label>`
      )
      .join('');

    document.getElementById('tchSectionsCheckList').innerHTML = sections
      .map(
        (s) => `
        <label class="chip-check-item">
          <input type="checkbox" name="tchSections" value="${s.id}" ${selectedSections.includes(s.id) ? 'checked' : ''} />
          <span class="truncate">${s.name}</span>
        </label>`
      )
      .join('');

    if (teacher) {
      const linkedUser = window.DB.users.getById(teacher.userId);
      title.textContent = 'Edit Teacher & Assignments';
      editId.value = teacher.id;
      empId.value = teacher.employeeId;
      dept.value = teacher.department;
      name.value = teacher.fullName;
      email.value = teacher.email;
      password.value = linkedUser?.password || 'Teacher@123';
    } else {
      title.textContent = 'Add New Teacher';
      editId.value = '';
      empId.value = `TCH-2026-00${window.DB.teachers.getAll().length + 1}`;
      dept.value = '';
      name.value = '';
      email.value = '';
      password.value = 'Teacher@123';
    }

    backdrop.classList.add('is-open');
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function closeTeacherModal() {
    const backdrop = document.getElementById('teacherModalBackdrop');
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  function handleTeacherSubmit(e) {
    e.preventDefault();

    const editId = document.getElementById('tchEditId').value;
    const employeeId = document.getElementById('tchEmployeeId').value.trim();
    const department = document.getElementById('tchDepartment').value.trim();
    const fullName = document.getElementById('tchFullName').value.trim();
    const email = document.getElementById('tchEmail').value.trim().toLowerCase();
    const password = document.getElementById('tchPassword').value.trim();

    if (!employeeId || !fullName || !email || password.length < 6) {
      window.Notify.error('Validation Error', 'Complete all fields and ensure password is 6+ characters.');
      return;
    }

    const subjectIds = [...document.querySelectorAll('input[name="tchSubjects"]:checked')].map((el) => el.value);
    const sectionIds = [...document.querySelectorAll('input[name="tchSections"]:checked')].map((el) => el.value);

    const existingUserWithEmail = window.DB.users
      .getAll()
      .find((u) => u.email.toLowerCase() === email && u.teacherId !== editId);

    if (existingUserWithEmail) {
      window.Notify.error('Email Already In Use', 'Please use a unique school email address.');
      return;
    }

    const avatar = window.AppConfig.createAvatarSVG(fullName, 'auto');

    if (editId) {
      const current = window.DB.teachers.getById(editId);
      window.DB.teachers.update(editId, {
        employeeId,
        department,
        fullName,
        email,
        subjectIds,
        sectionIds,
        avatar,
      });

      if (current?.userId) {
        window.DB.users.update(current.userId, {
          name: fullName,
          email,
          password,
          avatar,
        });
      }
      window.Notify.success('Teacher Updated', `${fullName} saved.`);
    } else {
      const newTeacherId = `tch_${Date.now().toString(36)}`;
      const newUser = window.DB.users.create({
        teacherId: newTeacherId,
        name: fullName,
        email,
        password,
        role: 'teacher',
        status: 'active',
        avatar,
      });

      window.DB.teachers.create({
        id: newTeacherId,
        userId: newUser.id,
        employeeId,
        department,
        fullName,
        email,
        subjectIds,
        sectionIds,
        status: 'active',
        avatar,
      });
      window.Notify.success('Teacher Account Created', `${fullName} can now sign in with ${email}.`);
    }

    closeTeacherModal();
    populateDepartmentFilter();
    renderTeachers();
  }

  async function toggleTeacherAccount(teacherId) {
    const tch = window.DB.teachers.getById(teacherId);
    if (!tch) return;

    const nextStatus = tch.status === 'active' ? 'inactive' : 'active';
    const ok = await window.Notify.confirm({
      title: nextStatus === 'inactive' ? 'Deactivate Teacher Account?' : 'Activate Teacher Account?',
      text:
        nextStatus === 'inactive'
          ? `${tch.fullName} will be blocked from logging in until reactivated.`
          : `${tch.fullName} will regain login access immediately.`,
      confirmText: nextStatus === 'inactive' ? 'Deactivate' : 'Activate',
      danger: nextStatus === 'inactive',
    });

    if (!ok) return;

    window.DB.teachers.update(teacherId, { status: nextStatus });
    if (tch.userId) {
      window.DB.users.update(tch.userId, { status: nextStatus });
    }
    window.Notify.success('Account Updated', `${tch.fullName} is now ${nextStatus}.`);
    renderTeachers();
  }
})(window);// Teacher management module
