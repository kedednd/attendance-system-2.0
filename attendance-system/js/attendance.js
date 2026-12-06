/**
 * AttendFlow - Tinder-Style Swipe Attendance Engine
 * --------------------------------------------------------------------------
 * Workflow:
 * 1. Select Class (Grade Level, Section, Subject filtered to logged-in teacher)
 * 2. Load Students
 * 3. Swipe Right = PRESENT | Swipe Left = ABSENT (GSAP physics + touch & mouse)
 * 4. Undo support, live counters, duplicate-submission lock, incomplete exit guard
 * 5. Attendance Completion screen + Summary + Save to LocalStorage
 */
(function (window) {
  'use strict';

  const DRAFT_KEY = window.AppConfig.STORAGE_PREFIX + 'active_attendance_draft';

  const State = {
    sessionUser: null,
    assignments: [],
    sections: [],
    subjects: [],
    students: [],
    selectedAssignment: null,
    queue: [],
    currentIndex: 0,
    history: [], // { student, status, timestamp }
    startedAt: null,
    isAnimating: false,
    completedSessionId: null,
  };

  document.addEventListener('DOMContentLoaded', () => {
    const user = window.AppLayout.init({
      pageId: 'attendance',
      title: 'Attendance',
      allowedRoles: ['teacher', 'admin'],
    });
    if (!user) return;

    State.sessionUser = user;
    loadInitialData();
    renderSetupStep();
  });

  function loadInitialData() {
    const allAssignments = window.DB.assignments.getAll();
    State.sections = window.DB.sections.getAll();
    State.subjects = window.DB.subjects.getAll();
    State.students = window.DB.students
      .getAll()
      .filter((s) => s.status !== 'archived');

    // Only show valid class assignments for logged-in teacher (Admins see all for demo/support)
    State.assignments =
      State.sessionUser.role === 'teacher'
        ? allAssignments.filter((a) => a.teacherId === State.sessionUser.teacherId)
        : allAssignments;
  }

  /* ========================================================================
     STEP 1: SELECT CLASS (Grade Level -> Section -> Subject)
     ======================================================================== */
  function renderSetupStep() {
    document.body.dataset.disableLenis = 'false';
    const root = document.getElementById('attendanceRoot');
    if (!root) return;

    if (!State.assignments.length) {
      root.innerHTML = `
        <div class="card">
          <div class="empty-state">
            <div class="empty-state__icon"><i class="ph ph-chalkboard-teacher"></i></div>
            <div class="empty-state__title">No Assigned Classes Found</div>
            <p class="empty-state__desc">You do not have any class assignments yet. Ask the administrator to assign sections and subjects to you.</p>
          </div>
        </div>
      `;
      return;
    }

    const gradeLevels = [...new Set(State.assignments.map((a) => a.gradeLevel))];

    root.innerHTML = `
      <div class="attendance-container" data-gsap-fade>
        <section class="setup-card">
          <div class="setup-card__banner">
            <div class="setup-card__eyebrow">
              <i class="ph-fill ph-hand-swipe-right"></i>
              <span>Step 1 of 2 &bull; Class Selection</span>
            </div>
            <h2 class="setup-card__title">Start Attendance Session</h2>
            <p class="setup-card__desc">Select your assigned grade level, section, and subject to load student cards.</p>
          </div>

          <form id="attendanceSetupForm" class="setup-form">
            <div class="form-group">
              <label for="selectGradeLevel" class="form-label">Grade / Year Level</label>
              <select id="selectGradeLevel" class="form-select" required>
                <option value="">Select Grade Level</option>
                ${gradeLevels.map((g) => `<option value="${g}">${g}</option>`).join('')}
              </select>
            </div>

            <div class="form-group">
              <label for="selectSection" class="form-label">Section</label>
              <select id="selectSection" class="form-select" disabled required>
                <option value="">Select Section</option>
              </select>
            </div>

            <div class="form-group">
              <label for="selectSubject" class="form-label">Subject</label>
              <select id="selectSubject" class="form-select" disabled required>
                <option value="">Select Subject</option>
              </select>
            </div>

            <div id="classPreviewBox" class="class-preview-pill hidden">
              <div class="class-preview-pill__meta">
                <div id="previewTitle" class="class-preview-pill__title truncate"></div>
                <div id="previewSub" class="class-preview-pill__sub truncate"></div>
              </div>
              <span id="previewCountBadge" class="badge badge--primary"></span>
            </div>

            <button type="submit" id="startAttendanceBtn" class="btn btn--primary btn--lg btn--block btn--shimmer" disabled>
              <i class="ph-bold ph-play-circle"></i>
              <span>Start Attendance</span>
            </button>
          </form>
        </section>
      </div>
    `;

    bindSetupEvents();
    window.AppAnim?.animateEntrance('[data-gsap-fade]');
  }

  function bindSetupEvents() {
    const gradeSelect = document.getElementById('selectGradeLevel');
    const sectionSelect = document.getElementById('selectSection');
    const subjectSelect = document.getElementById('selectSubject');
    const previewBox = document.getElementById('classPreviewBox');
    const previewTitle = document.getElementById('previewTitle');
    const previewSub = document.getElementById('previewSub');
    const previewBadge = document.getElementById('previewCountBadge');
    const startBtn = document.getElementById('startAttendanceBtn');
    const form = document.getElementById('attendanceSetupForm');

    function populateSections(grade) {
      const validSectionIds = [
        ...new Set(
          State.assignments
            .filter((a) => a.gradeLevel === grade)
            .map((a) => a.sectionId)
        ),
      ];
      const validSections = State.sections.filter((s) => validSectionIds.includes(s.id));

      sectionSelect.innerHTML = '<option value="">Select Section</option>';
      validSections.forEach((sec) => {
        const opt = document.createElement('option');
        opt.value = sec.id;
        opt.textContent = `${sec.name} (${sec.room || 'Room TBA'})`;
        sectionSelect.appendChild(opt);
      });
      sectionSelect.disabled = !validSections.length;

      subjectSelect.innerHTML = '<option value="">Select Subject</option>';
      subjectSelect.disabled = true;
      updatePreview();
    }

    function populateSubjects(grade, sectionId) {
      const validSubjectIds = [
        ...new Set(
          State.assignments
            .filter((a) => a.gradeLevel === grade && a.sectionId === sectionId)
            .map((a) => a.subjectId)
        ),
      ];
      const validSubjects = State.subjects.filter((s) => validSubjectIds.includes(s.id));

      subjectSelect.innerHTML = '<option value="">Select Subject</option>';
      validSubjects.forEach((sub) => {
        const opt = document.createElement('option');
        opt.value = sub.id;
        opt.textContent = `${sub.code} — ${sub.name}`;
        subjectSelect.appendChild(opt);
      });
      subjectSelect.disabled = !validSubjects.length;
      updatePreview();
    }

    function updatePreview() {
      const grade = gradeSelect.value;
      const sectionId = sectionSelect.value;
      const subjectId = subjectSelect.value;

      const assignment = State.assignments.find(
        (a) =>
          a.gradeLevel === grade &&
          a.sectionId === sectionId &&
          a.subjectId === subjectId
      );

      State.selectedAssignment = assignment || null;

      if (!assignment) {
        previewBox.classList.add('hidden');
        startBtn.disabled = true;
        return;
      }

      const sec = State.sections.find((s) => s.id === sectionId);
      const sub = State.subjects.find((s) => s.id === subjectId);
      const roster = State.students.filter((st) => st.sectionId === sectionId);

      previewTitle.textContent = `${sub ? sub.name : 'Subject'} • ${sec ? sec.name : ''}`;
      previewSub.textContent = `${assignment.schedule || 'Schedule TBA'} • ${window.AppConfig.formatDate()}`;
      previewBadge.textContent = `${roster.length} Students`;

      previewBox.classList.remove('hidden');
      startBtn.disabled = roster.length === 0;

      if (roster.length === 0) {
        window.Notify.warning('Empty Section', 'No active students are enrolled in this section.');
      }
    }

    gradeSelect.addEventListener('change', () => populateSections(gradeSelect.value));
    sectionSelect.addEventListener('change', () =>
      populateSubjects(gradeSelect.value, sectionSelect.value)
    );
    subjectSelect.addEventListener('change', updatePreview);

    // Pre-select if ?assignment=cls_1 was passed from Dashboard
    const params = new URLSearchParams(window.location.search);
    const presetId = params.get('assignment');
    if (presetId) {
      const preset = State.assignments.find((a) => a.id === presetId);
      if (preset) {
        gradeSelect.value = preset.gradeLevel;
        populateSections(preset.gradeLevel);
        sectionSelect.value = preset.sectionId;
        populateSubjects(preset.gradeLevel, preset.sectionId);
        subjectSelect.value = preset.subjectId;
        updatePreview();
      }
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!State.selectedAssignment) return;

      const today = window.AppConfig.getTodayISO();
      const existingToday = window.DB.attendanceSessions
        .getAll()
        .find(
          (s) =>
            s.sectionId === State.selectedAssignment.sectionId &&
            s.subjectId === State.selectedAssignment.subjectId &&
            s.date === today
        );

      if (existingToday) {
        const proceed = await window.Notify.confirm({
          title: 'Attendance Already Taken Today',
          text: 'An attendance session for this class and subject already exists for today. Starting again will replace today’s previous session to prevent duplicate records.',
          confirmText: 'Retake Attendance',
          cancelText: 'Cancel',
          icon: 'warning',
        });
        if (!proceed) return;
      }

      startAttendanceSession(State.selectedAssignment);
    });
  }

  /* ========================================================================
     STEP 2–5: START & SWIPE ATTENDANCE ARENA
     ======================================================================== */
  function startAttendanceSession(assignment) {
    const roster = State.students
      .filter((st) => st.sectionId === assignment.sectionId)
      .sort((a, b) => a.fullName.localeCompare(b.fullName));

    if (!roster.length) {
      window.Notify.error('No Students', 'Cannot start attendance with an empty roster.');
      return;
    }

    State.queue = roster;
    State.currentIndex = 0;
    State.history = [];
    State.startedAt = new Date().toISOString();
    State.isAnimating = false;
    State.completedSessionId = null;

    saveDraft();
    document.body.dataset.disableLenis = 'true';
    renderSwipeArena();
  }

  function saveDraft() {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          assignmentId: State.selectedAssignment?.id,
          currentIndex: State.currentIndex,
          history: State.history,
          startedAt: State.startedAt,
        })
      );
    } catch (_) {}
  }

  function clearDraft() {
    localStorage.removeItem(DRAFT_KEY);
  }

  function renderSwipeArena() {
    const root = document.getElementById('attendanceRoot');
    if (!root) return;

    const sec = State.sections.find((s) => s.id === State.selectedAssignment.sectionId);
    const sub = State.subjects.find((s) => s.id === State.selectedAssignment.subjectId);

    root.innerHTML = `
      <div class="swipe-arena">
        <!-- Session HUD -->
        <section class="session-hud">
          <div class="session-hud__top">
            <div class="session-hud__class">
              <div class="session-hud__subject truncate">${sub ? sub.name : 'Subject'}</div>
              <div class="session-hud__section truncate">
                ${State.selectedAssignment.gradeLevel} &bull; ${sec ? sec.name : 'Section'}
              </div>
            </div>
            <button type="button" id="endSessionEarlyBtn" class="btn btn--outline btn--sm">
              <i class="ph ph-x-circle"></i>
              <span>End</span>
            </button>
          </div>

          <div class="session-progress-row">
            <span id="hudProgressLabel">Student 1 of ${State.queue.length}</span>
            <span id="hudProgressPct">0%</span>
          </div>
          <div class="session-progress-track">
            <div id="hudProgressFill" class="session-progress-fill"></div>
          </div>

          <div class="session-counters">
            <div class="counter-chip counter-chip--present">
              <i class="ph-fill ph-check-circle"></i>
              <span>Present: <strong id="countPresent">0</strong></span>
            </div>
            <div class="counter-chip counter-chip--absent">
              <i class="ph-fill ph-x-circle"></i>
              <span>Absent: <strong id="countAbsent">0</strong></span>
            </div>
            <div class="counter-chip counter-chip--remaining">
              <i class="ph ph-users"></i>
              <span>Left: <strong id="countRemaining">${State.queue.length}</strong></span>
            </div>
          </div>
        </section>

        <!-- Tinder-Style Swipe Deck -->
        <section id="swipeStage" class="swipe-stage-wrap" aria-live="polite"></section>

        <!-- Direction Hints -->
        <div class="swipe-hints">
          <span class="swipe-hint-item text-absent">
            <i class="ph-bold ph-arrow-left"></i>
            <span>Swipe Left: Absent</span>
          </span>
          <span class="swipe-hint-item text-present">
            <span>Swipe Right: Present</span>
            <i class="ph-bold ph-arrow-right"></i>
          </span>
        </div>

        <!-- Touch-Friendly Action Controls -->
        <section class="swipe-controls" aria-label="Attendance Controls">
          <button type="button" id="btnMarkAbsent" class="action-circle action-circle--absent" aria-label="Mark Absent">
            <i class="ph-bold ph-x"></i>
          </button>
          <button type="button" id="btnUndoSwipe" class="action-circle action-circle--undo" aria-label="Undo Last Action" disabled>
            <i class="ph-bold ph-arrow-u-up-left"></i>
          </button>
          <button type="button" id="btnMarkPresent" class="action-circle action-circle--present" aria-label="Mark Present">
            <i class="ph-bold ph-check"></i>
          </button>
        </section>
      </div>
    `;

    bindArenaControls();
    updateHUD();
    renderCardDeck();
  }

  function bindArenaControls() {
    document.getElementById('btnMarkPresent')?.addEventListener('click', () => {
      triggerProgrammaticSwipe('present');
    });

    document.getElementById('btnMarkAbsent')?.addEventListener('click', () => {
      triggerProgrammaticSwipe('absent');
    });

    document.getElementById('btnUndoSwipe')?.addEventListener('click', handleUndo);

    document.getElementById('endSessionEarlyBtn')?.addEventListener('click', handleEndEarly);

    // Keyboard shortcuts for desktop testing (Left = Absent, Right = Present, Z = Undo)
    const keyHandler = (e) => {
      if (!document.getElementById('swipeStage')) {
        document.removeEventListener('keydown', keyHandler);
        return;
      }
      if (State.isAnimating) return;
      if (e.key === 'ArrowRight') triggerProgrammaticSwipe('present');
      if (e.key === 'ArrowLeft') triggerProgrammaticSwipe('absent');
      if ((e.key === 'z' || e.key === 'Z') && State.history.length > 0) handleUndo();
    };
    document.addEventListener('keydown', keyHandler);
  }

  function updateHUD() {
    const total = State.queue.length;
    const completed = State.history.length;
    const present = State.history.filter((h) => h.status === 'present').length;
    const absent = State.history.filter((h) => h.status === 'absent').length;
    const remaining = Math.max(0, total - completed);
    const pct = total ? Math.round((completed / total) * 100) : 0;

    const currentDisplay = Math.min(State.currentIndex + 1, total);

    const lbl = document.getElementById('hudProgressLabel');
    const pctEl = document.getElementById('hudProgressPct');
    const fill = document.getElementById('hudProgressFill');
    const cPresent = document.getElementById('countPresent');
    const cAbsent = document.getElementById('countAbsent');
    const cRem = document.getElementById('countRemaining');
    const undoBtn = document.getElementById('btnUndoSwipe');
    const btnPresent = document.getElementById('btnMarkPresent');
    const btnAbsent = document.getElementById('btnMarkAbsent');

    if (lbl) lbl.textContent = `Student ${currentDisplay} of ${total}`;
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (fill) fill.style.width = `${pct}%`;
    if (cPresent) cPresent.textContent = present;
    if (cAbsent) cAbsent.textContent = absent;
    if (cRem) cRem.textContent = remaining;

    if (undoBtn) undoBtn.disabled = State.history.length === 0 || State.isAnimating;
    if (btnPresent) btnPresent.disabled = State.isAnimating || State.currentIndex >= total;
    if (btnAbsent) btnAbsent.disabled = State.isAnimating || State.currentIndex >= total;
  }

  function renderCardDeck(animateEntryFrom = null) {
    const stage = document.getElementById('swipeStage');
    if (!stage) return;

    stage.innerHTML = '';

    // Check completion
    if (State.currentIndex >= State.queue.length) {
      finalizeAndShowCompletion();
      return;
    }

    const sec = State.sections.find((s) => s.id === State.selectedAssignment.sectionId);
    const sub = State.subjects.find((s) => s.id === State.selectedAssignment.subjectId);

    // Render up to 3 stacked cards (back -> next -> active) so top card sits on top cleanly
    const slice = State.queue.slice(State.currentIndex, State.currentIndex + 3);
    const layers = slice.map((student, idx) => ({ student, idx })).reverse();

    layers.forEach(({ student, idx }) => {
      const card = document.createElement('article');
      const tierClass =
        idx === 0
          ? 'swipe-card--active'
          : idx === 1
          ? 'swipe-card--next'
          : 'swipe-card--back';

      card.className = `swipe-card ${tierClass}`;
      card.dataset.studentId = student.id;

      card.innerHTML = `
        <div class="swipe-wash swipe-wash--present"></div>
        <div class="swipe-wash swipe-wash--absent"></div>

        <div class="swipe-stamp swipe-stamp--present">
          <i class="ph-bold ph-check-circle"></i>
          <span>PRESENT</span>
        </div>
        <div class="swipe-stamp swipe-stamp--absent">
          <i class="ph-bold ph-x-circle"></i>
          <span>ABSENT</span>
        </div>

        <div class="student-card__top">
          <span class="badge badge--neutral">${State.selectedAssignment.gradeLevel}</span>
          <span class="badge badge--primary">${sec ? sec.name : 'Section'}</span>
        </div>

        <div class="student-card__profile">
          <div class="student-card__avatar-ring">
            <img src="${student.avatar}" alt="${student.fullName}" class="student-card__avatar" draggable="false" />
          </div>
          <h3 class="student-card__name">${student.fullName}</h3>
          <div class="student-card__id">
            <i class="ph ph-identification-card"></i>
            <span>ID: ${student.studentId}</span>
          </div>
        </div>

        <div class="student-card__details">
          <div class="student-detail-box">
            <div class="student-detail-box__label">Subject</div>
            <div class="student-detail-box__val truncate">${sub ? sub.name : 'Subject'}</div>
          </div>
          <div class="student-detail-box">
            <div class="student-detail-box__label">Gender &amp; Status</div>
            <div class="student-detail-box__val truncate">${student.gender} &bull; Active</div>
          </div>
        </div>
      `;

      stage.appendChild(card);

      if (idx === 0) {
        attachDragPhysics(card);

        if (typeof window.gsap !== 'undefined') {
          if (animateEntryFrom) {
            // Returning via Undo
            window.gsap.fromTo(
              card,
              { x: animateEntryFrom, rotation: animateEntryFrom > 0 ? 14 : -14, opacity: 0 },
              { x: 0, rotation: 0, opacity: 1, duration: 0.34, ease: 'power3.out' }
            );
          } else {
            // Smooth promotion from underneath stack
            window.gsap.fromTo(
              card,
              { scale: 0.95, y: 10 },
              { scale: 1, y: 0, duration: 0.28, ease: 'power2.out' }
            );
          }
        }
      }
    });
  }

  /* ========================================================================
     GSAP TOUCH + MOUSE SWIPE PHYSICS
     ======================================================================== */
  function attachDragPhysics(card) {
    let startX = 0;
    let startY = 0;
    let currentX = 0;
    let currentY = 0;
    let isDragging = false;
    let pointerId = null;

    const stampPresent = card.querySelector('.swipe-stamp--present');
    const stampAbsent = card.querySelector('.swipe-stamp--absent');
    const washPresent = card.querySelector('.swipe-wash--present');
    const washAbsent = card.querySelector('.swipe-wash--absent');

    const THRESHOLD = Math.min(115, Math.max(78, window.innerWidth * 0.24));

    function setVisualDragState(dx, dy) {
      const rotation = Math.max(-18, Math.min(18, dx * 0.065));
      const progress = Math.min(1, Math.abs(dx) / THRESHOLD);

      if (typeof window.gsap !== 'undefined') {
        window.gsap.set(card, { x: dx, y: dy * 0.25, rotation });
      } else {
        card.style.transform = `translate3d(${dx}px, ${dy * 0.25}px, 0) rotate(${rotation}deg)`;
      }

      if (dx > 8) {
        stampPresent.style.opacity = progress;
        washPresent.style.opacity = progress * 0.9;
        stampAbsent.style.opacity = 0;
        washAbsent.style.opacity = 0;
      } else if (dx < -8) {
        stampAbsent.style.opacity = progress;
        washAbsent.style.opacity = progress * 0.9;
        stampPresent.style.opacity = 0;
        washPresent.style.opacity = 0;
      } else {
        stampPresent.style.opacity = 0;
        stampAbsent.style.opacity = 0;
        washPresent.style.opacity = 0;
        washAbsent.style.opacity = 0;
      }
    }

    card.addEventListener('pointerdown', (e) => {
      if (State.isAnimating || e.button > 0) return;
      isDragging = true;
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      currentX = 0;
      currentY = 0;
      card.setPointerCapture(pointerId);
      if (typeof window.gsap !== 'undefined') {
        window.gsap.killTweensOf(card);
      }
    });

    card.addEventListener('pointermove', (e) => {
      if (!isDragging || e.pointerId !== pointerId || State.isAnimating) return;
      currentX = e.clientX - startX;
      currentY = e.clientY - startY;
      setVisualDragState(currentX, currentY);
    });

    const handleRelease = (e) => {
      if (!isDragging || e.pointerId !== pointerId) return;
      isDragging = false;
      try {
        card.releasePointerCapture(pointerId);
      } catch (_) {}

      if (currentX >= THRESHOLD) {
        commitSwipe(card, 'present');
      } else if (currentX <= -THRESHOLD) {
        commitSwipe(card, 'absent');
      } else {
        // Snap back smoothly
        stampPresent.style.opacity = 0;
        stampAbsent.style.opacity = 0;
        washPresent.style.opacity = 0;
        washAbsent.style.opacity = 0;

        if (typeof window.gsap !== 'undefined') {
          window.gsap.to(card, {
            x: 0,
            y: 0,
            rotation: 0,
            duration: 0.4,
            ease: 'back.out(1.7)',
          });
        } else {
          card.style.transform = '';
        }
      }
    };

    card.addEventListener('pointerup', handleRelease);
    card.addEventListener('pointercancel', handleRelease);
  }

  function triggerProgrammaticSwipe(status) {
    if (State.isAnimating) return;
    const activeCard = document.querySelector('.swipe-card--active');
    if (!activeCard) return;

    const stamp = activeCard.querySelector(`.swipe-stamp--${status}`);
    const wash = activeCard.querySelector(`.swipe-wash--${status}`);
    if (stamp) stamp.style.opacity = 1;
    if (wash) wash.style.opacity = 0.9;

    commitSwipe(activeCard, status);
  }

  function commitSwipe(card, status) {
    // Prevent duplicate submissions for the same card
    if (State.isAnimating) return;
    const student = State.queue[State.currentIndex];
    if (!student) return;
    if (State.history.some((h) => h.student.id === student.id)) return;

    State.isAnimating = true;
    updateHUD();

    // Subtle mobile vibration feedback if enabled
    const settings = window.DB.settings.get();
    if (settings.allowSwipeHaptics !== false && navigator.vibrate) {
      navigator.vibrate(status === 'present' ? 16 : 26);
    }

    // Record immediately
    State.history.push({
      student,
      status,
      timestamp: new Date().toISOString(),
    });
    State.currentIndex += 1;
    saveDraft();

    const direction = status === 'present' ? 1 : -1;
    const exitX = direction * Math.max(window.innerWidth * 0.9, 380);

    const afterExit = () => {
      State.isAnimating = false;
      updateHUD();
      renderCardDeck();
    };

    if (typeof window.gsap !== 'undefined') {
      window.gsap.to(card, {
        x: exitX,
        y: 35,
        rotation: direction * 20,
        opacity: 0,
        duration: 0.32,
        ease: 'power2.in',
        onComplete: afterExit,
      });
    } else {
      afterExit();
    }
  }

  function handleUndo() {
    if (State.isAnimating || State.history.length === 0) return;

    const last = State.history.pop();
    State.currentIndex = Math.max(0, State.currentIndex - 1);
    saveDraft();

    updateHUD();
    const enterFrom = last.status === 'present' ? 160 : -160;
    renderCardDeck(enterFrom);
    window.Notify.info('Action Undone', `Reverted ${last.student.fullName}`);
  }

  /* ========================================================================
     INCOMPLETE SESSION GUARD (Never auto-mark remaining absent silently)
     ======================================================================== */
  async function handleEndEarly() {
  const remainingCount = State.queue.length - State.history.length;
  
  if (remainingCount === 0) {
    finalizeAndShowCompletion();
    return;
  }
  
  if (typeof window.Swal === 'undefined') {
    const ok = window.confirm(
      `${remainingCount} students have not been checked yet. Exit and discard unsaved progress?`
    );
    if (ok) {
      clearDraft();
      renderSetupStep();
    }
    return;
  }
  
  const hasMarked = State.history.length > 0;
  
  const res = await window.Swal.fire({
    title: 'Attendance Incomplete',
    html: `<strong>${remainingCount}</strong> student${remainingCount === 1 ? ' is' : 's are'} still unmarked. Remaining students won't be marked absent unless you confirm.`,
    icon: 'warning',
    showCancelButton: true,
    showDenyButton: true,
    confirmButtonText: hasMarked ? 'Save Marked & Exit' : 'Discard & Exit',
    denyButtonText: 'Mark Remaining Absent',
    cancelButtonText: 'Continue Swiping',
    customClass: {
      popup: 'attendflow-swal attendflow-swal--stacked',
    },
  });
  
  if (res.isConfirmed) {
    if (!hasMarked) {
      clearDraft();
      window.Notify.info('Session Cancelled', 'No attendance records were saved.');
      renderSetupStep();
      return;
    }
    finalizeAndShowCompletion(true);
  } else if (res.isDenied) {
    const remainingStudents = State.queue.slice(State.currentIndex);
    remainingStudents.forEach((st) => {
      State.history.push({
        student: st,
        status: 'absent',
        timestamp: new Date().toISOString(),
      });
    });
    State.currentIndex = State.queue.length;
    finalizeAndShowCompletion();
  }
}

  /* ========================================================================
     STEP 6: SAVE & ATTENDANCE COMPLETION SCREEN
     ======================================================================== */
  function finalizeAndShowCompletion(isPartial = false) {
    document.body.dataset.disableLenis = 'false';
    clearDraft();

    const today = window.AppConfig.getTodayISO();
    const completedAt = new Date().toISOString();
    const assignment = State.selectedAssignment;

    const presentCount = State.history.filter((h) => h.status === 'present').length;
    const absentCount = State.history.filter((h) => h.status === 'absent').length;
    const totalChecked = State.history.length;
    const percentage = totalChecked ? Math.round((presentCount / totalChecked) * 100) : 0;

    // Prevent duplicates: replace existing records for same section + subject + date
    const existingSessions = window.DB.attendanceSessions.getAll();
    const prevTodaySessions = existingSessions.filter(
      (s) =>
        s.sectionId === assignment.sectionId &&
        s.subjectId === assignment.subjectId &&
        s.date === today
    );
    const prevSessionIds = prevTodaySessions.map((s) => s.id);

    if (prevSessionIds.length) {
      window.DB.attendanceSessions.replaceAll(
        existingSessions.filter((s) => !prevSessionIds.includes(s.id))
      );
      window.DB.attendanceRecords.replaceAll(
        window.DB.attendanceRecords
          .getAll()
          .filter((r) => !prevSessionIds.includes(r.sessionId))
      );
    }

    const newSession = window.DB.attendanceSessions.create({
      teacherId: assignment.teacherId,
      gradeLevel: assignment.gradeLevel,
      sectionId: assignment.sectionId,
      subjectId: assignment.subjectId,
      date: today,
      startedAt: State.startedAt,
      completedAt,
      totalStudents: totalChecked,
      presentCount,
      absentCount,
      lateCount: 0,
      isPartial,
    });

    State.completedSessionId = newSession.id;

    State.history.forEach((entry) => {
      window.DB.attendanceRecords.create({
        sessionId: newSession.id,
        studentId: entry.student.id,
        sectionId: assignment.sectionId,
        subjectId: assignment.subjectId,
        teacherId: assignment.teacherId,
        gradeLevel: assignment.gradeLevel,
        date: today,
        status: entry.status,
        timestamp: entry.timestamp,
      });
    });

    window.Notify.success(
      'Attendance Saved',
      `${presentCount} Present, ${absentCount} Absent (${percentage}%)`
    );

    renderCompletionScreen({
      assignment,
      totalChecked,
      presentCount,
      absentCount,
      percentage,
      completedAt,
    });
  }

  function renderCompletionScreen({
    assignment,
    totalChecked,
    presentCount,
    absentCount,
    percentage,
    completedAt,
  }) {
    const root = document.getElementById('attendanceRoot');
    if (!root) return;

    const sec = State.sections.find((s) => s.id === assignment.sectionId);
    const sub = State.subjects.find((s) => s.id === assignment.subjectId);
    const formattedDateTime = new Date(completedAt).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    root.innerHTML = `
      <div class="attendance-container" data-gsap-fade>
        <section class="completion-card">
          <div class="completion-badge-icon">
            <i class="ph-fill ph-check-circle"></i>
          </div>
          <h2 class="completion-title">Attendance Completed!</h2>
          <p class="completion-subtitle">All attendance entries have been recorded and saved locally.</p>

          <div class="completion-stats-grid">
            <div class="completion-stat">
              <div class="completion-stat__val">${totalChecked}</div>
              <div class="completion-stat__lbl">Total Students</div>
            </div>
            <div class="completion-stat">
              <div class="completion-stat__val text-present">${presentCount}</div>
              <div class="completion-stat__lbl">Present</div>
            </div>
            <div class="completion-stat">
              <div class="completion-stat__val text-absent">${absentCount}</div>
              <div class="completion-stat__lbl">Absent</div>
            </div>
            <div class="completion-stat">
              <div class="completion-stat__val">${percentage}%</div>
              <div class="completion-stat__lbl">Attendance Rate</div>
            </div>
          </div>

          <div class="completion-meta-box">
            <div class="completion-meta-row">
              <span>Year Level &amp; Section</span>
              <span>${assignment.gradeLevel} &bull; ${sec ? sec.name : ''}</span>
            </div>
            <div class="completion-meta-row">
              <span>Subject</span>
              <span>${sub ? sub.name : ''}</span>
            </div>
            <div class="completion-meta-row">
              <span>Date &amp; Time</span>
              <span>${formattedDateTime}</span>
            </div>
          </div>

          <div class="completion-actions">
            <button type="button" id="toggleSummaryBtn" class="btn btn--outline btn--block">
              <i class="ph ph-list-checks"></i>
              <span>View Attendance Summary</span>
            </button>
            <button type="button" id="finishAttendanceBtn" class="btn btn--primary btn--block btn--shimmer">
              <i class="ph-bold ph-check"></i>
              <span>Finish Attendance</span>
            </button>
          </div>

          <div id="summaryPanel" class="summary-list hidden"></div>
        </section>
      </div>
    `;

    const summaryPanel = document.getElementById('summaryPanel');
    const toggleBtn = document.getElementById('toggleSummaryBtn');
    const finishBtn = document.getElementById('finishAttendanceBtn');

    toggleBtn.addEventListener('click', () => {
      const isHidden = summaryPanel.classList.contains('hidden');
      if (isHidden) {
        summaryPanel.innerHTML = State.history
          .map((item) => {
            const badgeCls = item.status === 'present' ? 'badge--present' : 'badge--absent';
            const label = item.status === 'present' ? 'Present' : 'Absent';
            return `
              <div class="summary-row">
                <div class="summary-row__student">
                  <img src="${item.student.avatar}" alt="${item.student.fullName}" class="avatar avatar--sm" />
                  <div class="truncate">
                    <div class="summary-row__name truncate">${item.student.fullName}</div>
                    <div class="summary-row__id">ID: ${item.student.studentId}</div>
                  </div>
                </div>
                <span class="badge ${badgeCls}">${label}</span>
              </div>
            `;
          })
          .join('');
        summaryPanel.classList.remove('hidden');
        toggleBtn.innerHTML = '<i class="ph ph-eye-slash"></i><span>Hide Summary</span>';
      } else {
        summaryPanel.classList.add('hidden');
        toggleBtn.innerHTML = '<i class="ph ph-list-checks"></i><span>View Attendance Summary</span>';
      }
    });

    finishBtn.addEventListener('click', () => {
      window.AppAnim.showLoader('Updating records...');
      setTimeout(() => {
        window.AppConfig.navigateTo('dashboard.html');
      }, 450);
    });

    window.AppAnim?.animateEntrance('[data-gsap-fade]');
  }
})(window);// Swipe-based attendance module
