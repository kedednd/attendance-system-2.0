/**
 * AttendFlow - Reports & Analytics Module (PDF, Excel/CSV, Print)
 */
(function(window) {
  'use strict';
  
  let activeReport = 'daily';
  let currentUser = null;
  let currentExportData = { title: 'Attendance Report', headers: [], rows: [] };
  
  document.addEventListener('DOMContentLoaded', () => {
    const session = window.AppLayout.init({
      pageId: 'reports',
      title: 'Reports',
      allowedRoles: ['admin', 'teacher'],
    });
    if (!session) return;
    
    currentUser = session;
    document.getElementById('repDateInput').value = window.AppConfig.getTodayISO();
    
    populateFilters();
    renderReport();
    bindEvents();
    window.AppAnim?.animateEntrance('[data-gsap-fade]');
  });
  
  function populateFilters() {
    const sections = window.DB.sections.getAll();
    const subjects = window.DB.subjects.getAll();
    const secSel = document.getElementById('repSectionFilter');
    const subSel = document.getElementById('repSubjectFilter');
    
    sections.forEach((s) => {
      secSel.innerHTML += `<option value="${s.id}">${s.name}</option>`;
    });
    subjects.forEach((sub) => {
      subSel.innerHTML += `<option value="${sub.id}">${sub.name}</option>`;
    });
  }
  
  function bindEvents() {
    const pillTabsEl = document.querySelector('.pill-tabs');
    pillTabsEl?.addEventListener('click', (e) => {
      const tab = e.target.closest('.pill-tab');
      if (!tab || tab.dataset.tab === activeReport) return;
      activeReport = tab.dataset.tab;
      window.AppAnim?.syncCarouselTab(pillTabsEl, activeReport);
      renderReport();
    });
    
    ['repDateInput', 'repSectionFilter', 'repSubjectFilter'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', renderReport);
    });
    
    document.getElementById('exportPdfBtn')?.addEventListener('click', exportPDF);
    document.getElementById('exportExcelBtn')?.addEventListener('click', exportExcelCSV);
    document.getElementById('printReportBtn')?.addEventListener('click', () => {
      window.print();
    });
  }
  
  function getFilteredRecords() {
    const dateVal = document.getElementById('repDateInput').value || window.AppConfig.getTodayISO();
    const sectionId = document.getElementById('repSectionFilter').value;
    const subjectId = document.getElementById('repSubjectFilter').value;
    
    let records = window.DB.attendanceRecords.getAll();
    if (currentUser.role === 'teacher') {
      records = records.filter((r) => r.teacherId === currentUser.teacherId);
    }
    
    return records.filter((r) => {
      const matchSec = !sectionId || r.sectionId === sectionId;
      const matchSub = !subjectId || r.subjectId === subjectId;
      let matchTime = true;
      
      if (activeReport === 'daily') {
        matchTime = r.date === dateVal;
      } else if (activeReport === 'monthly') {
        matchTime = r.date.slice(0, 7) === dateVal.slice(0, 7);
      }
      
      return matchSec && matchSub && matchTime;
    });
  }
  
  function renderReport() {
    const records = getFilteredRecords();
    const students = window.DB.students.getAll();
    const sections = window.DB.sections.getAll();
    const subjects = window.DB.subjects.getAll();
    const settings = window.DB.settings.get();
    const dateVal = document.getElementById('repDateInput').value || window.AppConfig.getTodayISO();
    
    const present = records.filter((r) => r.status === 'present').length;
    const absent = records.filter((r) => r.status === 'absent').length;
    const late = records.filter((r) => r.status === 'late').length;
    const pct = records.length ? Math.round(((present + late) / records.length) * 100) : 0;
    
    document.getElementById('reportKpiStrip').innerHTML = `
      <div class="report-kpi-box">
        <div class="report-kpi-box__val">${records.length}</div>
        <div class="report-kpi-box__lbl">Total Check-ins</div>
      </div>
      <div class="report-kpi-box">
        <div class="report-kpi-box__val text-present">${present}</div>
        <div class="report-kpi-box__lbl">Present</div>
      </div>
      <div class="report-kpi-box">
        <div class="report-kpi-box__val text-absent">${absent}</div>
        <div class="report-kpi-box__lbl">Absent${late ? ` (${late} Late)` : ''}</div>
      </div>
      <div class="report-kpi-box">
        <div class="report-kpi-box__val">${pct}%</div>
        <div class="report-kpi-box__lbl">Attendance Rate</div>
      </div>
    `;
    
    let title = '';
    let subtitle = '';
    let headers = [];
    let rows = [];
    
    if (activeReport === 'daily' || activeReport === 'monthly') {
      title = activeReport === 'daily' ? 'Daily Attendance Report' : 'Monthly Attendance Report';
      subtitle =
        activeReport === 'daily' ?
        `Date: ${window.AppConfig.formatDate(dateVal)}` :
        `Month: ${dateVal.slice(0, 7)}`;
      headers = ['Student ID', 'Student Name', 'Section', 'Subject', 'Date', 'Status'];
      rows = records.map((r) => {
        const stu = students.find((s) => s.id === r.studentId);
        const sec = sections.find((s) => s.id === r.sectionId);
        const sub = subjects.find((s) => s.id === r.subjectId);
        return [
          stu ? stu.studentId : '—',
          stu ? stu.fullName : 'Student',
          sec ? sec.name : '—',
          sub ? sub.name : '—',
          r.date,
          r.status.toUpperCase(),
        ];
      });
    } else if (activeReport === 'student') {
      title = 'Individual Student Attendance Report';
      subtitle = 'Cumulative attendance summary per student';
      headers = ['Student ID', 'Student Name', 'Section', 'Present', 'Absent', 'Late', 'Rate'];
      const stuIds = [...new Set(records.map((r) => r.studentId))];
      rows = stuIds.map((id) => {
        const stu = students.find((s) => s.id === id);
        const sec = sections.find((s) => s.id === stu?.sectionId);
        const rList = records.filter((r) => r.studentId === id);
        const p = rList.filter((r) => r.status === 'present').length;
        const a = rList.filter((r) => r.status === 'absent').length;
        const l = rList.filter((r) => r.status === 'late').length;
        const rate = rList.length ? Math.round(((p + l) / rList.length) * 100) + '%' : '0%';
        return [stu?.studentId || '—', stu?.fullName || 'Student', sec?.name || '—', p, a, l, rate];
      });
    } else if (activeReport === 'section') {
      title = 'Section Attendance Report';
      subtitle = 'Attendance performance grouped by section';
      headers = ['Section', 'Grade Level', 'Total Logs', 'Present', 'Absent', 'Late', 'Rate'];
      rows = sections.map((sec) => {
        const rList = records.filter((r) => r.sectionId === sec.id);
        const p = rList.filter((r) => r.status === 'present').length;
        const a = rList.filter((r) => r.status === 'absent').length;
        const l = rList.filter((r) => r.status === 'late').length;
        const rate = rList.length ? Math.round(((p + l) / rList.length) * 100) + '%' : 'No data';
        return [sec.name, sec.gradeLevel, rList.length, p, a, l, rate];
      });
    } else if (activeReport === 'subject') {
      title = 'Subject Attendance Report';
      subtitle = 'Attendance performance grouped by subject';
      headers = ['Code', 'Subject Name', 'Total Logs', 'Present', 'Absent', 'Late', 'Rate'];
      rows = subjects.map((sub) => {
        const rList = records.filter((r) => r.subjectId === sub.id);
        const p = rList.filter((r) => r.status === 'present').length;
        const a = rList.filter((r) => r.status === 'absent').length;
        const l = rList.filter((r) => r.status === 'late').length;
        const rate = rList.length ? Math.round(((p + l) / rList.length) * 100) + '%' : 'No data';
        return [sub.code, sub.name, rList.length, p, a, l, rate];
      });
    }
    
    currentExportData = { title, subtitle, headers, rows };
    
    document.getElementById('reportTableTitle').textContent = title;
    document.getElementById('reportTableSub').textContent = subtitle;
    
    document.getElementById('printReportHeader').innerHTML = `
      <h2 style="margin:0;color:#02223A;">${settings.schoolName || 'AttendFlow Academy'}</h2>
      <div style="font-size:12px;color:#4B6275;">${settings.schoolAddress || ''} &bull; AY ${settings.academicYear || '2026-2027'} (${settings.semester || '1st Semester'})</div>
      <div style="margin-top:6px;font-weight:600;color:#02223A;">${title} — ${subtitle}</div>
    `;
    
    const thead = document.getElementById('reportTableHead');
    const tbody = document.getElementById('reportTableBody');
    
    thead.innerHTML = `<tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr>`;
    
    if (!rows.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="${headers.length}" style="text-align:center;padding:2rem;color:var(--color-text-secondary);">
            No attendance records match the selected filters.
          </td>
        </tr>
      `;
      return;
    }
    
    tbody.innerHTML = rows
      .map(
        (row) =>
        `<tr>${row
            .map((cell) => {
              if (cell === 'PRESENT') return `<td><span class="badge badge--present">Present</span></td>`;
              if (cell === 'ABSENT') return `<td><span class="badge badge--absent">Absent</span></td>`;
              if (cell === 'LATE') return `<td><span class="badge badge--late">Late</span></td>`;
              return `<td>${cell}</td>`;
            })
            .join('')}</tr>`
      )
      .join('');
  }
  
  function exportPDF() {
    if (!currentExportData.rows.length) {
      window.Notify.warning('Nothing to Export', 'No data rows available for the current filters.');
      return;
    }
    
    if (typeof window.jspdf === 'undefined') {
      window.Notify.info('Print Fallback', 'Opening print dialog to save as PDF.');
      window.print();
      return;
    }
    
    const settings = window.DB.settings.get();
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    
    doc.setFontSize(15);
    doc.setTextColor(2, 34, 58); // #02223A Maastricht Blue
    doc.text(settings.schoolName || 'AttendFlow Academy', 14, 16);
    
    doc.setFontSize(10);
    doc.setTextColor(75, 98, 117);
    doc.text(`${currentExportData.title} • ${currentExportData.subtitle}`, 14, 22);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 27);
    
    if (typeof doc.autoTable === 'function') {
      doc.autoTable({
        startY: 32,
        head: [currentExportData.headers],
        body: currentExportData.rows,
        headStyles: { fillColor: [2, 34, 58], textColor: [244, 250, 252], fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: [2, 34, 58] },
        alternateRowStyles: { fillColor: [244, 250, 252] }, // #F4FAFC Clear
        margin: { left: 14, right: 14 },
      });
    }
    
    const fileName = `AttendFlow_${activeReport}_${window.AppConfig.getTodayISO()}.pdf`;
    doc.save(fileName);
    window.Notify.success('PDF Exported', fileName);
  }
  
  function exportExcelCSV() {
    if (!currentExportData.rows.length) {
      window.Notify.warning('Nothing to Export', 'No data rows available for the current filters.');
      return;
    }
    
    const escapeCell = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const csvLines = [
      currentExportData.headers.map(escapeCell).join(','),
      ...currentExportData.rows.map((r) => r.map(escapeCell).join(',')),
    ];
    
    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const fileName = `AttendFlow_${activeReport}_${window.AppConfig.getTodayISO()}.csv`;
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    
    window.Notify.success('Excel CSV Exported', fileName);
  }
})(window);