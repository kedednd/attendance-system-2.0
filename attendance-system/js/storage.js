/**
 * AttendFlow - LocalStorage Data Layer & Supabase-Ready Repository
 */
(function (window) {
  'use strict';

  const PREFIX = window.AppConfig.STORAGE_PREFIX;

  const KEYS = {
    USERS: PREFIX + 'users',
    TEACHERS: PREFIX + 'teachers',
    STUDENTS: PREFIX + 'students',
    GRADE_LEVELS: PREFIX + 'grade_levels',
    SECTIONS: PREFIX + 'sections',
    SUBJECTS: PREFIX + 'subjects',
    ASSIGNMENTS: PREFIX + 'class_assignments',
    ATTENDANCE_SESSIONS: PREFIX + 'attendance_sessions',
    ATTENDANCE_RECORDS: PREFIX + 'attendance_records',
    SETTINGS: PREFIX + 'settings',
    SEEDED: PREFIX + 'seeded_v1',
  };

  function readStore(key, fallback = []) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      console.error('Storage read error:', key, err);
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.error('Storage write error:', key, err);
      return false;
    }
  }

  function generateId(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function createRepository(storageKey, idPrefix) {
    return {
      getAll() {
        // SUPABASE READY: return supabase.from(table).select('*')
        return readStore(storageKey, []);
      },
      getById(id) {
        return this.getAll().find((item) => item.id === id) || null;
      },
      create(payload) {
        const items = this.getAll();
        const newItem = {
          id: payload.id || generateId(idPrefix),
          createdAt: new Date().toISOString(),
          ...payload,
        };
        items.push(newItem);
        writeStore(storageKey, items);
        return newItem;
      },
      update(id, updates) {
        const items = this.getAll();
        const idx = items.findIndex((item) => item.id === id);
        if (idx === -1) return null;
        items[idx] = {
          ...items[idx],
          ...updates,
          updatedAt: new Date().toISOString(),
        };
        writeStore(storageKey, items);
        return items[idx];
      },
      remove(id) {
        const items = this.getAll();
        const filtered = items.filter((item) => item.id !== id);
        writeStore(storageKey, filtered);
        return filtered.length !== items.length;
      },
      replaceAll(items) {
        writeStore(storageKey, items);
        return items;
      },
    };
  }

  function seedMockData(force = false) {
    if (!force && localStorage.getItem(KEYS.SEEDED)) return;

    const avatar = (name) => window.AppConfig.createAvatarSVG(name, 'auto');
    const today = window.AppConfig.getTodayISO();
    const yDate = new Date();
    yDate.setDate(yDate.getDate() - 1);
    const yOffset = yDate.getTimezoneOffset();
    const yesterday = new Date(yDate.getTime() - yOffset * 60000).toISOString().split('T')[0];

    const users = [
      {
        id: 'usr_admin_1',
        name: 'Dr. Arthur Pendelton',
        email: 'admin@attendflow.edu',
        password: 'Admin@123',
        role: 'admin',
        status: 'active',
        avatar: avatar('Arthur Pendelton'),
      },
      {
        id: 'usr_teacher_1',
        teacherId: 'tch_1',
        name: 'Prof. Elena Reyes',
        email: 'elena.reyes@attendflow.edu',
        password: 'Teacher@123',
        role: 'teacher',
        status: 'active',
        avatar: avatar('Elena Reyes'),
      },
      {
        id: 'usr_teacher_2',
        teacherId: 'tch_2',
        name: 'Mr. Marco Santos',
        email: 'marco.santos@attendflow.edu',
        password: 'Teacher@123',
        role: 'teacher',
        status: 'active',
        avatar: avatar('Marco Santos'),
      },
    ];

    const gradeLevels = [
      { id: 'grd_11', name: 'Grade 11' },
      { id: 'grd_12', name: 'Grade 12' },
    ];

    const sections = [
      { id: 'sec_1', name: 'STEM 11-A', gradeLevelId: 'grd_11', gradeLevel: 'Grade 11', adviserId: 'tch_1', room: 'Room 201', status: 'active' },
      { id: 'sec_2', name: 'ABM 11-B', gradeLevelId: 'grd_11', gradeLevel: 'Grade 11', adviserId: 'tch_1', room: 'Room 204', status: 'active' },
      { id: 'sec_3', name: 'HUMSS 12-A', gradeLevelId: 'grd_12', gradeLevel: 'Grade 12', adviserId: 'tch_2', room: 'Room 302', status: 'active' },
      { id: 'sec_4', name: 'STEM 12-B', gradeLevelId: 'grd_12', gradeLevel: 'Grade 12', adviserId: 'tch_2', room: 'Room 305', status: 'active' },
    ];

    const subjects = [
      { id: 'sub_1', code: 'MATH-111', name: 'Pre-Calculus', gradeLevel: 'Grade 11' },
      { id: 'sub_2', code: 'PHYS-112', name: 'General Physics 1', gradeLevel: 'Grade 11' },
      { id: 'sub_3', code: 'ACCTG-111', name: 'Fundamentals of ABM', gradeLevel: 'Grade 11' },
      { id: 'sub_4', code: 'LIT-121', name: '21st Century Literature', gradeLevel: 'Grade 12' },
      { id: 'sub_5', code: 'BIO-122', name: 'General Biology 2', gradeLevel: 'Grade 12' },
      { id: 'sub_6', code: 'RSCH-123', name: 'Practical Research 2', gradeLevel: 'Grade 12' },
    ];

    const teachers = [
      {
        id: 'tch_1',
        userId: 'usr_teacher_1',
        employeeId: 'TCH-2026-001',
        fullName: 'Prof. Elena Reyes',
        email: 'elena.reyes@attendflow.edu',
        department: 'STEM & Business',
        subjectIds: ['sub_1', 'sub_2', 'sub_3'],
        sectionIds: ['sec_1', 'sec_2'],
        status: 'active',
        avatar: avatar('Elena Reyes'),
      },
      {
        id: 'tch_2',
        userId: 'usr_teacher_2',
        employeeId: 'TCH-2026-002',
        fullName: 'Mr. Marco Santos',
        email: 'marco.santos@attendflow.edu',
        department: 'Humanities & Science',
        subjectIds: ['sub_4', 'sub_5', 'sub_6'],
        sectionIds: ['sec_3', 'sec_4'],
        status: 'active',
        avatar: avatar('Marco Santos'),
      },
    ];

    const assignments = [
      { id: 'cls_1', teacherId: 'tch_1', gradeLevel: 'Grade 11', sectionId: 'sec_1', subjectId: 'sub_1', schedule: 'MWF 08:00 AM - 09:00 AM', academicYear: '2026-2027', semester: '1st Semester' },
      { id: 'cls_2', teacherId: 'tch_1', gradeLevel: 'Grade 11', sectionId: 'sec_1', subjectId: 'sub_2', schedule: 'TTH 09:30 AM - 11:00 AM', academicYear: '2026-2027', semester: '1st Semester' },
      { id: 'cls_3', teacherId: 'tch_1', gradeLevel: 'Grade 11', sectionId: 'sec_2', subjectId: 'sub_3', schedule: 'MWF 10:30 AM - 11:30 AM', academicYear: '2026-2027', semester: '1st Semester' },
      { id: 'cls_4', teacherId: 'tch_2', gradeLevel: 'Grade 12', sectionId: 'sec_3', subjectId: 'sub_4', schedule: 'MWF 01:00 PM - 02:00 PM', academicYear: '2026-2027', semester: '1st Semester' },
      { id: 'cls_5', teacherId: 'tch_2', gradeLevel: 'Grade 12', sectionId: 'sec_4', subjectId: 'sub_5', schedule: 'TTH 01:30 PM - 03:00 PM', academicYear: '2026-2027', semester: '1st Semester' },
      { id: 'cls_6', teacherId: 'tch_2', gradeLevel: 'Grade 12', sectionId: 'sec_4', subjectId: 'sub_6', schedule: 'MWF 02:30 PM - 03:30 PM', academicYear: '2026-2027', semester: '1st Semester' },
    ];

    const rawStudents = [
      ['2026-1101', 'Liam Gabriel Cruz', 'Male', 'Grade 11', 'sec_1'],
      ['2026-1102', 'Sophia Mae Mendoza', 'Female', 'Grade 11', 'sec_1'],
      ['2026-1103', 'Noah Daniel Bautista', 'Male', 'Grade 11', 'sec_1'],
      ['2026-1104', 'Chloe Angela Villanueva', 'Female', 'Grade 11', 'sec_1'],
      ['2026-1105', 'Ethan Rafael Aquino', 'Male', 'Grade 11', 'sec_1'],
      ['2026-1106', 'Isabella Grace Torres', 'Female', 'Grade 11', 'sec_1'],
      ['2026-1107', 'Lucas Miguel Navarro', 'Male', 'Grade 11', 'sec_1'],
      ['2026-1108', 'Mia Claire Ramos', 'Female', 'Grade 11', 'sec_1'],

      ['2026-1109', 'Ava Nicole Castillo', 'Female', 'Grade 11', 'sec_2'],
      ['2026-1110', 'Oliver James Garcia', 'Male', 'Grade 11', 'sec_2'],
      ['2026-1111', 'Hannah Joy Salazar', 'Female', 'Grade 11', 'sec_2'],
      ['2026-1112', 'Mateo Luis Morales', 'Male', 'Grade 11', 'sec_2'],
      ['2026-1113', 'Zoe Patricia Lim', 'Female', 'Grade 11', 'sec_2'],
      ['2026-1114', 'Caleb Andrew Tan', 'Male', 'Grade 11', 'sec_2'],

      ['2026-1201', 'Gabriela Rose Domingo', 'Female', 'Grade 12', 'sec_3'],
      ['2026-1202', 'Julian Carlo Mercado', 'Male', 'Grade 12', 'sec_3'],
      ['2026-1203', 'Samantha Bea Flores', 'Female', 'Grade 12', 'sec_3'],
      ['2026-1204', 'Sebastian Kyle Ocampo', 'Male', 'Grade 12', 'sec_3'],
      ['2026-1205', 'Natalie Faith Soriano', 'Female', 'Grade 12', 'sec_3'],

      ['2026-1206', 'Adrian Paolo Pascual', 'Male', 'Grade 12', 'sec_4'],
      ['2026-1207', 'Camille Denise Rivera', 'Female', 'Grade 12', 'sec_4'],
      ['2026-1208', 'Nathaniel Bryce Uy', 'Male', 'Grade 12', 'sec_4'],
      ['2026-1209', 'Bianca Marie Del Rosario', 'Female', 'Grade 12', 'sec_4'],
      ['2026-1210', 'Dominic Vince Velasco', 'Male', 'Grade 12', 'sec_4'],
    ];

    const students = rawStudents.map(([studentId, fullName, gender, gradeLevel, sectionId], idx) => ({
      id: `stu_${idx + 1}`,
      studentId,
      fullName,
      gender,
      gradeLevel,
      sectionId,
      status: 'active',
      avatar: avatar(fullName),
    }));

    const attendanceSessions = [
      {
        id: 'sess_1',
        teacherId: 'tch_1',
        gradeLevel: 'Grade 11',
        sectionId: 'sec_2',
        subjectId: 'sub_3',
        date: today,
        startedAt: `${today}T08:02:00.000Z`,
        completedAt: `${today}T08:06:00.000Z`,
        totalStudents: 6,
        presentCount: 5,
        absentCount: 1,
        lateCount: 0,
      },
      {
        id: 'sess_2',
        teacherId: 'tch_2',
        gradeLevel: 'Grade 12',
        sectionId: 'sec_3',
        subjectId: 'sub_4',
        date: yesterday,
        startedAt: `${yesterday}T13:00:00.000Z`,
        completedAt: `${yesterday}T13:04:00.000Z`,
        totalStudents: 5,
        presentCount: 4,
        absentCount: 0,
        lateCount: 1,
      },
    ];

    const attendanceRecords = [
      { id: 'rec_1', sessionId: 'sess_1', studentId: 'stu_9', sectionId: 'sec_2', subjectId: 'sub_3', teacherId: 'tch_1', gradeLevel: 'Grade 11', date: today, status: 'present', timestamp: `${today}T08:03:00.000Z` },
      { id: 'rec_2', sessionId: 'sess_1', studentId: 'stu_10', sectionId: 'sec_2', subjectId: 'sub_3', teacherId: 'tch_1', gradeLevel: 'Grade 11', date: today, status: 'present', timestamp: `${today}T08:03:20.000Z` },
      { id: 'rec_3', sessionId: 'sess_1', studentId: 'stu_11', sectionId: 'sec_2', subjectId: 'sub_3', teacherId: 'tch_1', gradeLevel: 'Grade 11', date: today, status: 'absent', timestamp: `${today}T08:03:45.000Z` },
      { id: 'rec_4', sessionId: 'sess_1', studentId: 'stu_12', sectionId: 'sec_2', subjectId: 'sub_3', teacherId: 'tch_1', gradeLevel: 'Grade 11', date: today, status: 'present', timestamp: `${today}T08:04:10.000Z` },
      { id: 'rec_5', sessionId: 'sess_1', studentId: 'stu_13', sectionId: 'sec_2', subjectId: 'sub_3', teacherId: 'tch_1', gradeLevel: 'Grade 11', date: today, status: 'present', timestamp: `${today}T08:04:30.000Z` },
      { id: 'rec_6', sessionId: 'sess_1', studentId: 'stu_14', sectionId: 'sec_2', subjectId: 'sub_3', teacherId: 'tch_1', gradeLevel: 'Grade 11', date: today, status: 'present', timestamp: `${today}T08:05:00.000Z` },

      { id: 'rec_7', sessionId: 'sess_2', studentId: 'stu_15', sectionId: 'sec_3', subjectId: 'sub_4', teacherId: 'tch_2', gradeLevel: 'Grade 12', date: yesterday, status: 'present', timestamp: `${yesterday}T13:01:00.000Z` },
      { id: 'rec_8', sessionId: 'sess_2', studentId: 'stu_16', sectionId: 'sec_3', subjectId: 'sub_4', teacherId: 'tch_2', gradeLevel: 'Grade 12', date: yesterday, status: 'late', timestamp: `${yesterday}T13:01:30.000Z` },
      { id: 'rec_9', sessionId: 'sess_2', studentId: 'stu_17', sectionId: 'sec_3', subjectId: 'sub_4', teacherId: 'tch_2', gradeLevel: 'Grade 12', date: yesterday, status: 'present', timestamp: `${yesterday}T13:02:00.000Z` },
      { id: 'rec_10', sessionId: 'sess_2', studentId: 'stu_18', sectionId: 'sec_3', subjectId: 'sub_4', teacherId: 'tch_2', gradeLevel: 'Grade 12', date: yesterday, status: 'present', timestamp: `${yesterday}T13:02:30.000Z` },
      { id: 'rec_11', sessionId: 'sess_2', studentId: 'stu_19', sectionId: 'sec_3', subjectId: 'sub_4', teacherId: 'tch_2', gradeLevel: 'Grade 12', date: yesterday, status: 'present', timestamp: `${yesterday}T13:03:00.000Z` },
    ];

    const settings = {
      schoolName: 'St. Augustine Academy',
      schoolAddress: '142 Academic Boulevard, Metro Manila',
      schoolEmail: 'registrar@attendflow.edu',
      schoolLogo: '',
      academicYear: '2026-2027',
      semester: '1st Semester',
      lateGraceMinutes: 15,
      allowSwipeHaptics: true,
      enableAnimations: true,
    };

    writeStore(KEYS.USERS, users);
    writeStore(KEYS.GRADE_LEVELS, gradeLevels);
    writeStore(KEYS.SECTIONS, sections);
    writeStore(KEYS.SUBJECTS, subjects);
    writeStore(KEYS.TEACHERS, teachers);
    writeStore(KEYS.ASSIGNMENTS, assignments);
    writeStore(KEYS.STUDENTS, students);
    writeStore(KEYS.ATTENDANCE_SESSIONS, attendanceSessions);
    writeStore(KEYS.ATTENDANCE_RECORDS, attendanceRecords);
    writeStore(KEYS.SETTINGS, settings);
    localStorage.setItem(KEYS.SEEDED, 'true');
  }

  seedMockData(false);

  window.DB = {
    keys: KEYS,
    users: createRepository(KEYS.USERS, 'usr'),
    teachers: createRepository(KEYS.TEACHERS, 'tch'),
    students: createRepository(KEYS.STUDENTS, 'stu'),
    gradeLevels: createRepository(KEYS.GRADE_LEVELS, 'grd'),
    sections: createRepository(KEYS.SECTIONS, 'sec'),
    subjects: createRepository(KEYS.SUBJECTS, 'sub'),
    assignments: createRepository(KEYS.ASSIGNMENTS, 'cls'),
    attendanceSessions: createRepository(KEYS.ATTENDANCE_SESSIONS, 'sess'),
    attendanceRecords: createRepository(KEYS.ATTENDANCE_RECORDS, 'rec'),
    settings: {
      get() {
        return readStore(KEYS.SETTINGS, {});
      },
      update(updates) {
        const current = this.get();
        const next = { ...current, ...updates };
        writeStore(KEYS.SETTINGS, next);
        return next;
      },
    },
    resetDemoData() {
      Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
      seedMockData(true);
    },
  };
})(window);// storage.js — add application logic here.
