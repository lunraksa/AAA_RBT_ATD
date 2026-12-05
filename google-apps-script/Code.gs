/**
 * AAA Robotics - Live Google Sheets Auto-Sync (បញ្ជីឈ្មោះសិស្ស)
 * Updates the SAME live Google Sheet in place (no duplicate files!) with:
 *   - Tab 1 ("សរុបចំនួនសិស្ស"): Executive banner, KPI cards, live COUNTIF/COUNTIFS/SUM
 *     breakdown by Level (Level 01-06, 3D, AI, HTML, Python + custom), Branch, and Day,
 *     plus an embedded Column Chart.
 *   - Tab 2 ("បញ្ជីឈ្មោះសិស្ស"): Complete live student directory (ALL students from Firebase).
 *
 * ONE-TIME SETUP (~60 seconds):
 * 1. Open your Google Sheet:
 *    https://docs.google.com/spreadsheets/d/1K_AxtJONIaWeAPgnKGD2BgsUt5PwCviSguJAa1ckdmw/edit
 * 2. Click Extensions -> Apps Script
 * 3. Delete everything in Code.gs and paste this entire script, then click Save
 * 4. Run "syncFromFirebase" once (click Run -> Authorize) to pull all students immediately!
 * 5. (Optional for automatic 1-minute updates): Run "enableAutoSyncTrigger" once OR
 *    use the custom menu "AAA Robotics -> Turn ON Auto-Sync (Every 1 Min)" inside the sheet.
 * 6. (For instant updates when adding students in the web app):
 *    Click Deploy -> New deployment -> Web app -> Execute as: Me | Who has access: Anyone -> Deploy
 *    Copy the Web App URL (https://script.google.com/macros/s/.../exec) and paste it into
 *    Settings -> Telegram & Sheets -> Google Sheets Auto-Sync URL in the web app!
 */

var LIVE_SHEET_ID = '1K_AxtJONIaWeAPgnKGD2BgsUt5PwCviSguJAa1ckdmw';
var FIREBASE_STUDENTS_URL = 'https://system-300c6-default-rtdb.firebaseio.com/students.json';
var DEFAULT_SHEET_TITLE = 'បញ្ជីឈ្មោះសិស្ស';
var SUMMARY_TAB_NAME = 'សរុបចំនួនសិស្ស';
var ROSTER_TAB_NAME = 'បញ្ជីឈ្មោះសិស្ស';

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('AAA Robotics')
      .addItem('Sync All Students from Firebase Now', 'syncFromFirebase')
      .addSeparator()
      .addItem('Turn ON Auto-Sync (Every 1 Min)', 'enableAutoSyncTrigger')
      .addItem('Turn OFF Auto-Sync', 'disableAutoSyncTrigger')
      .addToUi();
  } catch (e) { }
}

function enableAutoSyncTrigger() {
  disableAutoSyncTrigger();
  ScriptApp.newTrigger('syncFromFirebase')
    .timeBased()
    .everyMinutes(1)
    .create();
  syncFromFirebase();
  try {
    SpreadsheetApp.getUi().alert('Auto-Sync Enabled! This Google Sheet will now automatically sync all students from Firebase every 1 minute.');
  } catch (e) { }
}

function disableAutoSyncTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'syncFromFirebase') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
}

function normalizeLevelName_(rawClass) {
  var cleaned = String(rawClass || '').trim();
  if (!cleaned) return 'Unassigned';
  var compact = cleaned.toLowerCase().replace(/[\s_-]+/g, '');
  if (/^(level|lvl|l)0?1$/.test(compact)) return 'Level 01';
  if (/^(level|lvl|l)0?2$/.test(compact)) return 'Level 02';
  if (/^(level|lvl|l)0?3$/.test(compact)) return 'Level 03';
  if (/^(level|lvl|l)0?4$/.test(compact)) return 'Level 04';
  if (/^(level|lvl|l)0?5$/.test(compact)) return 'Level 05';
  if (/^(level|lvl|l)0?6$/.test(compact)) return 'Level 06';
  if (compact === '3d') return '3D';
  if (compact === 'ai') return 'AI';
  if (compact === 'html') return 'HTML';
  if (compact === 'python') return 'Python';
  return cleaned;
}

function buildSummaryFromStudents_(students, filters) {
  filters = filters || { branch: 'all', day: 'all' };
  var branchFilter = filters.branch || 'all';
  var dayFilter = filters.day || 'all';

  var filtered = (students || []).filter(function(s) {
    if (!s || typeof s !== 'object') return false;
    if (branchFilter !== 'all' && (s.branch || 'Funmall') !== branchFilter) return false;
    if (dayFilter !== 'all' && String(s.department || 'Saturday').toLowerCase() !== String(dayFilter).toLowerCase()) return false;
    return true;
  });

  // Sort cleanly by Student ID number (STU-001, STU-002, ...)
  filtered.sort(function(a, b) {
    var na = parseInt(String(a.id || '').replace(/\D/g, ''), 10) || 0;
    var nb = parseInt(String(b.id || '').replace(/\D/g, ''), 10) || 0;
    return na - nb || String(a.id || '').localeCompare(String(b.id || ''));
  });

  var baseBranches = ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
  var branchMap = {};
  var branches = [];
  if (branchFilter !== 'all') {
    branches.push(branchFilter);
    branchMap[branchFilter] = true;
  } else {
    baseBranches.forEach(function(b) {
      if (!branchMap[b]) { branchMap[b] = true; branches.push(b); }
    });
    filtered.forEach(function(s) {
      var b = s.branch || 'Funmall';
      if (!branchMap[b]) { branchMap[b] = true; branches.push(b); }
    });
  }

  var primaryOrder = ['Level 01', 'Level 02', 'Level 03', 'Level 04', 'Level 05', 'Level 06', '3D', 'AI', 'HTML', 'Python'];
  var bucketMap = {};
  var bucketOrder = [];

  function ensureBucket(label) {
    if (!bucketMap[label]) {
      var byBranch = {};
      branches.forEach(function(b) { byBranch[b] = 0; });
      bucketMap[label] = {
        label: label,
        count: 0,
        percentage: 0,
        saturdayCount: 0,
        sundayCount: 0,
        byBranch: byBranch,
        students: []
      };
      bucketOrder.push(label);
    }
    return bucketMap[label];
  }

  primaryOrder.forEach(ensureBucket);

  filtered.forEach(function(s) {
    var lvl = normalizeLevelName_(s.class);
    var bucket = ensureBucket(lvl);
    var br = s.branch || 'Funmall';
    var isSun = String(s.department || 'Saturday').toLowerCase() === 'sunday';
    bucket.count += 1;
    if (isSun) bucket.sundayCount += 1; else bucket.saturdayCount += 1;
    if (bucket.byBranch[br] === undefined) bucket.byBranch[br] = 0;
    bucket.byBranch[br] += 1;
    bucket.students.push(s);
  });

  var total = filtered.length;
  var categories = bucketOrder.map(function(lbl) {
    var c = bucketMap[lbl];
    c.percentage = total > 0 ? Number(((c.count / total) * 100).toFixed(1)) : 0;
    return c;
  });

  var countsByLevel = {};
  categories.forEach(function(c) { countsByLevel[c.label] = c.count; });

  return {
    totalStudents: total,
    branches: branches,
    categories: categories,
    countsByLevel: countsByLevel,
    students: filtered,
    filters: { branch: branchFilter, day: dayFilter }
  };
}

function fetchStudentsFromFirebase_() {
  var res = UrlFetchApp.fetch(FIREBASE_STUDENTS_URL, { muteHttpExceptions: true });
  if (res.getResponseCode() < 200 || res.getResponseCode() >= 300) {
    throw new Error('Firebase RTDB fetch failed: HTTP ' + res.getResponseCode());
  }
  var raw = JSON.parse(res.getContentText() || 'null');
  if (!raw || typeof raw !== 'object') return [];
  var list = [];
  Object.keys(raw).forEach(function(k) {
    var s = raw[k];
    if (s && typeof s === 'object') {
      if (!s.id) s.id = k;
      list.push(s);
    }
  });
  return list;
}

function getTargetSpreadsheet_(sheetId) {
  var id = sheetId || LIVE_SHEET_ID;
  if (id) {
    try {
      return SpreadsheetApp.openById(id);
    } catch (e) { }
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  return SpreadsheetApp.create(DEFAULT_SHEET_TITLE);
}

function getOrCreateTab_(ss, tabName, fallbackFirst) {
  var sheet = ss.getSheetByName(tabName);
  if (sheet) return sheet;
  if (fallbackFirst) {
    var first = ss.getSheets()[0];
    if (first && first.getName() !== ROSTER_TAB_NAME) {
      first.setName(tabName);
      return first;
    }
  }
  return ss.insertSheet(tabName);
}

function colLetter_(colIdx) {
  var n = colIdx, s = '';
  while (n > 0) {
    var rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function updateLiveSpreadsheet_(summary, options) {
  options = options || {};
  var title = options.title || DEFAULT_SHEET_TITLE;
  var includeStudentList = options.includeStudentList !== false;
  var ss = getTargetSpreadsheet_(options.sheetId);
  try {
    if (ss.getName() !== title) ss.rename(title);
  } catch (e) { }

  var summarySheet = getOrCreateTab_(ss, SUMMARY_TAB_NAME, true);
  var rosterSheet = getOrCreateTab_(ss, ROSTER_TAB_NAME, false);

  var tz = Session.getScriptTimeZone() || 'Asia/Phnom_Penh';
  var dateStr = options.dateStr || Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm');
  var branches = summary.branches || ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
  var categories = summary.categories || [];
  var branchLabel = (summary.filters && summary.filters.branch && summary.filters.branch !== 'all') ? summary.filters.branch : 'All Branches';
  var dayLabel = (summary.filters && summary.filters.day && summary.filters.day !== 'all') ? summary.filters.day : 'All Days';

  var levelThemes = {
    'Level 01': { bg: '#E0E7FF', fg: '#3730A3' },
    'Level 02': { bg: '#CCFBF1', fg: '#0F766E' },
    'Level 03': { bg: '#ECFCCB', fg: '#3F6212' },
    'Level 04': { bg: '#FFE4E6', fg: '#BE123C' },
    'Level 05': { bg: '#FAE8FF', fg: '#86198F' },
    'Level 06': { bg: '#FFEDD5', fg: '#9A3412' },
    'AI':       { bg: '#DCFCE7', fg: '#15803D' },
    '3D':       { bg: '#E0F2FE', fg: '#0369A1' },
    'HTML':     { bg: '#F3E8FF', fg: '#7E22CE' },
    'Python':   { bg: '#FEF3C7', fg: '#B45309' }
  };

  // ================================================================
  // 1. UPDATE TAB 2 FIRST: FULL STUDENT DIRECTORY (បញ្ជីឈ្មោះសិស្ស)
  // ================================================================
  if (includeStudentList) {
    var existingFilter = rosterSheet.getFilter();
    if (existingFilter) existingFilter.remove();
    rosterSheet.clear();

    var rHeaders = ['No.', 'Student ID', 'Student Name', 'Level / Program', 'Branch', 'Schedule Day', 'Session', 'Email'];

    rosterSheet.getRange(1, 1, 1, rHeaders.length).merge()
      .setValue(title + '   •   បញ្ជីឈ្មោះសិស្សលម្អិត (LIVE STUDENT DIRECTORY)')
      .setBackground('#0F172A').setFontColor('#FFFFFF')
      .setFontFamily('Arial').setFontSize(14).setFontWeight('bold')
      .setHorizontalAlignment('left').setVerticalAlignment('middle');
    rosterSheet.setRowHeight(1, 42);

    rosterSheet.getRange(2, 1, 1, rHeaders.length).merge()
      .setValue('Total Students: ' + (summary.totalStudents || 0) + '    |    Branch: ' + branchLabel + '    |    Schedule: ' + dayLabel + '    |    Last Synced: ' + dateStr)
      .setBackground('#EFF6FF').setFontColor('#1E40AF')
      .setFontFamily('Arial').setFontSize(10).setFontWeight('bold')
      .setHorizontalAlignment('left').setVerticalAlignment('middle');
    rosterSheet.setRowHeight(2, 26);
    rosterSheet.setRowHeight(3, 10);

    rosterSheet.getRange(4, 1, 1, rHeaders.length).setValues([rHeaders])
      .setBackground('#1E293B').setFontColor('#FFFFFF')
      .setFontFamily('Arial').setFontSize(10).setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    rosterSheet.setRowHeight(4, 32);

    // Flatten all students cleanly (sorted by Student ID)
    var flatStudents = [];
    if (Array.isArray(summary.students) && summary.students.length > 0) {
      flatStudents = summary.students.slice();
    } else {
      categories.forEach(function(cat) {
        (cat.students || []).forEach(function(s) { flatStudents.push(s); });
      });
    }
    flatStudents.sort(function(a, b) {
      var na = parseInt(String(a.id || '').replace(/\D/g, ''), 10) || 0;
      var nb = parseInt(String(b.id || '').replace(/\D/g, ''), 10) || 0;
      return na - nb || String(a.id || '').localeCompare(String(b.id || ''));
    });

    var rosterRows = flatStudents.map(function(s, idx) {
      return [
        idx + 1,
        s.id || '',
        s.name || '',
        normalizeLevelName_(s.class),
        s.branch || 'Funmall',
        s.department || 'Saturday',
        s.session || 'Session 1',
        s.email || ''
      ];
    });

    if (rosterRows.length > 0) {
      rosterSheet.getRange(5, 1, rosterRows.length, rHeaders.length).setValues(rosterRows)
        .setFontFamily('Arial').setFontSize(10).setVerticalAlignment('middle');

      var bgColors = [];
      var fontColors = [];
      var fontWeights = [];
      var hAligns = [];
      for (var j = 0; j < rosterRows.length; j++) {
        var rowBg = (j % 2 === 1) ? '#F8FAFC' : '#FFFFFF';
        var lvl = rosterRows[j][3];
        var theme = levelThemes[lvl] || { bg: '#F1F5F9', fg: '#334155' };
        var isSun = String(rosterRows[j][5]).toLowerCase() === 'sunday';

        bgColors.push([rowBg, rowBg, rowBg, theme.bg, rowBg, rowBg, rowBg, rowBg]);
        fontColors.push(['#475569', '#2563EB', '#0F172A', theme.fg, '#1E293B', isSun ? '#DB2777' : '#2563EB', '#475569', '#475569']);
        fontWeights.push(['normal', 'bold', 'bold', 'bold', 'normal', 'bold', 'normal', 'normal']);
        hAligns.push(['center', 'center', 'left', 'center', 'center', 'center', 'center', 'left']);
      }
      var bodyRange = rosterSheet.getRange(5, 1, rosterRows.length, rHeaders.length);
      bodyRange.setBackgrounds(bgColors)
        .setFontColors(fontColors)
        .setFontWeights(fontWeights)
        .setHorizontalAlignments(hAligns);
      rosterSheet.setRowHeightsForced(5, rosterRows.length, 26);
      rosterSheet.getRange(4, 1, rosterRows.length + 1, rHeaders.length).createFilter();
    }

    rosterSheet.getRange(4, 1, Math.max(1, rosterRows.length) + 1, rHeaders.length)
      .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
    rosterSheet.setFrozenRows(4);
    for (var m = 1; m <= rHeaders.length; m++) {
      rosterSheet.autoResizeColumn(m);
      rosterSheet.setColumnWidth(m, Math.max(rosterSheet.getColumnWidth(m) + 20, m === 3 ? 220 : 105));
    }
  }

  // ================================================================
  // 2. UPDATE TAB 1: EXECUTIVE LIVE FORMULA DASHBOARD (សរុបចំនួនសិស្ស)
  // ================================================================
  var oldCharts = summarySheet.getCharts();
  for (var ch = 0; ch < oldCharts.length; ch++) {
    summarySheet.removeChart(oldCharts[ch]);
  }
  summarySheet.clear();
  try { summarySheet.clearConditionalFormatRules(); } catch (e) { }

  var headers = ['Level / Program', 'Total Students', 'Share (%)', 'Saturday', 'Sunday'].concat(branches);
  var totalCols = Math.max(headers.length, 10);
  var rosterRef = "'" + ROSTER_TAB_NAME + "'";

  // Row 1: Executive Emerald Banner (full width A1:J1)
  summarySheet.getRange(1, 1, 1, totalCols).merge()
    .setValue(title + '   •   AAA ROBOTICS ACADEMY')
    .setBackground('#064E3B').setFontColor('#FFFFFF')
    .setFontFamily('Arial').setFontSize(16).setFontWeight('bold')
    .setHorizontalAlignment('left').setVerticalAlignment('middle');
  summarySheet.setRowHeight(1, 50);

  // Row 2: Live Metadata Strip
  summarySheet.getRange(2, 1, 1, totalCols).merge()
    .setValue('Last Synced: ' + dateStr + '    |    Branch: ' + branchLabel + '    |    Schedule: ' + dayLabel + '    |    Total Students: ' + (summary.totalStudents || 0) + '    |    Live Auto-Sync')
    .setBackground('#ECFDF5').setFontColor('#065F46')
    .setFontFamily('Arial').setFontSize(10).setFontWeight('bold')
    .setHorizontalAlignment('left').setVerticalAlignment('middle');
  summarySheet.setRowHeight(2, 28);
  summarySheet.setRowHeight(3, 12);

  // Rows 4-5: Full-Width 10-Card Executive KPI Strip (A4:J5)
  // TOTAL STUDENTS | LEVEL 01 | LEVEL 02 | LEVEL 03 | LEVEL 04 | LEVEL 05 | 3D | AI | HTML | PYTHON
  var headerRow = 7;
  var dataStartRow = headerRow + 1;
  var totalRowNum = dataStartRow + categories.length;
  var lastDataRow = Math.max(dataStartRow, totalRowNum - 1);

  var kpis = [
    { label: 'TOTAL STUDENTS', formula: '=COUNTA(' + rosterRef + '!$B$5:$B)',          labelBg: '#0F172A', labelFg: '#FFFFFF', valBg: '#1E293B', valFg: '#FFFFFF' },
    { label: 'LEVEL 01',       formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,"Level 01")', labelBg: '#4F46E5', labelFg: '#FFFFFF', valBg: '#EEF2FF', valFg: '#3730A3' },
    { label: 'LEVEL 02',       formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,"Level 02")', labelBg: '#0D9488', labelFg: '#FFFFFF', valBg: '#F0FDFA', valFg: '#0F766E' },
    { label: 'LEVEL 03',       formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,"Level 03")', labelBg: '#65A30D', labelFg: '#FFFFFF', valBg: '#F7FEE7', valFg: '#3F6212' },
    { label: 'LEVEL 04',       formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,"Level 04")', labelBg: '#E11D48', labelFg: '#FFFFFF', valBg: '#FFF1F2', valFg: '#BE123C' },
    { label: 'LEVEL 05',       formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,"Level 05")', labelBg: '#A21CAF', labelFg: '#FFFFFF', valBg: '#FDF4FF', valFg: '#86198F' },
    { label: '3D',             formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,"3D")',       labelBg: '#0284C7', labelFg: '#FFFFFF', valBg: '#F0F9FF', valFg: '#0369A1' },
    { label: 'AI',             formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,"AI")',       labelBg: '#16A34A', labelFg: '#FFFFFF', valBg: '#F0FDF4', valFg: '#15803D' },
    { label: 'HTML',           formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,"HTML")',     labelBg: '#7C3AED', labelFg: '#FFFFFF', valBg: '#F5F3FF', valFg: '#6D28D9' },
    { label: 'PYTHON',         formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,"Python")',   labelBg: '#D97706', labelFg: '#FFFFFF', valBg: '#FFFBEB', valFg: '#B45309' }
  ];
  summarySheet.setRowHeight(4, 26);
  summarySheet.setRowHeight(5, 42);
  for (var k = 0; k < kpis.length; k++) {
    var col = k + 1;
    summarySheet.getRange(4, col).setValue(kpis[k].label)
      .setBackground(kpis[k].labelBg).setFontColor(kpis[k].labelFg)
      .setFontFamily('Arial').setFontSize(9).setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    summarySheet.getRange(5, col).setFormula(kpis[k].formula)
      .setBackground(kpis[k].valBg).setFontColor(kpis[k].valFg)
      .setFontFamily('Arial').setFontSize(19).setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
  }
  summarySheet.getRange(4, 1, 2, kpis.length)
    .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
  summarySheet.setRowHeight(6, 14);

  // Row 7: Breakdown Table Header
  summarySheet.getRange(headerRow, 1, 1, headers.length).setValues([headers])
    .setBackground('#0F172A').setFontColor('#FFFFFF')
    .setFontFamily('Arial').setFontSize(10).setFontWeight('bold')
    .setHorizontalAlignment('center').setVerticalAlignment('middle');
  summarySheet.getRange(headerRow, 1).setHorizontalAlignment('left');
  summarySheet.setRowHeight(headerRow, 34);

  // Rows 8..N: Live COUNTIF / COUNTIFS formulas per Level!
  if (categories.length > 0) {
    var tableRows = categories.map(function(cat, idx) {
      var r = dataStartRow + idx;
      var row = [
        cat.label,
        '=COUNTIF(' + rosterRef + '!$D$5:$D, A' + r + ')',
        '=IF($B$' + totalRowNum + '>0, B' + r + '/$B$' + totalRowNum + ', 0)',
        '=COUNTIFS(' + rosterRef + '!$D$5:$D, A' + r + ', ' + rosterRef + '!$F$5:$F, "Saturday")',
        '=COUNTIFS(' + rosterRef + '!$D$5:$D, A' + r + ', ' + rosterRef + '!$F$5:$F, "Sunday")'
      ];
      for (var b = 0; b < branches.length; b++) {
        var bColLetter = colLetter_(6 + b);
        row.push('=COUNTIFS(' + rosterRef + '!$D$5:$D, A' + r + ', ' + rosterRef + '!$E$5:$E, ' + bColLetter + '$' + headerRow + ')');
      }
      return row;
    });

    var dataRange = summarySheet.getRange(dataStartRow, 1, tableRows.length, headers.length);
    dataRange.setValues(tableRows)
      .setFontFamily('Arial').setFontSize(10)
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    summarySheet.getRange(dataStartRow, 3, tableRows.length, 1).setNumberFormat('0.0%');

    for (var i = 0; i < categories.length; i++) {
      var r = dataStartRow + i;
      summarySheet.setRowHeight(r, 30);
      var rBg = (i % 2 === 1) ? '#F8FAFC' : '#FFFFFF';
      summarySheet.getRange(r, 1, 1, headers.length).setBackground(rBg).setFontColor('#1E293B');
      var t = levelThemes[categories[i].label] || { bg: '#F1F5F9', fg: '#334155' };
      summarySheet.getRange(r, 1).setBackground(t.bg).setFontColor(t.fg).setFontWeight('bold').setHorizontalAlignment('left');
      summarySheet.getRange(r, 2).setFontWeight('bold').setFontSize(11).setFontColor('#0F172A');
      summarySheet.getRange(r, 3).setFontColor('#475569').setFontWeight('bold');
      summarySheet.getRange(r, 4).setFontColor('#2563EB').setFontWeight('bold');
      summarySheet.getRange(r, 5).setFontColor('#DB2777').setFontWeight('bold');
      if (headers.length >= 6) {
        summarySheet.getRange(r, 6, 1, headers.length - 5).setFontWeight('bold');
      }
    }

    // Subtle conditional formatting: mute 0s in branch columns so real counts pop cleanly
    if (headers.length >= 6) {
      var branchDataRange = summarySheet.getRange(dataStartRow, 6, tableRows.length, headers.length - 5);
      var zeroRule = SpreadsheetApp.newConditionalFormatRule()
        .whenNumberEqualTo(0)
        .setFontColor('#CBD5E1')
        .setBold(false)
        .setRanges([branchDataRange])
        .build();
      summarySheet.setConditionalFormatRules([zeroRule]);
    }
  }

  // Total Row with live =SUM() formulas
  var totalRowValues = ['TOTAL ENROLLED'];
  for (var tc = 2; tc <= headers.length; tc++) {
    if (tc === 3) {
      totalRowValues.push('=IF(B' + totalRowNum + '>0, 1, 0)');
    } else {
      var ltr = colLetter_(tc);
      totalRowValues.push(categories.length > 0 ? '=SUM(' + ltr + dataStartRow + ':' + ltr + lastDataRow + ')' : 0);
    }
  }
  summarySheet.getRange(totalRowNum, 1, 1, headers.length).setValues([totalRowValues])
    .setBackground('#D1FAE5').setFontColor('#064E3B')
    .setFontFamily('Arial').setFontSize(11).setFontWeight('bold')
    .setHorizontalAlignment('center').setVerticalAlignment('middle');
  summarySheet.getRange(totalRowNum, 1).setHorizontalAlignment('left');
  summarySheet.getRange(totalRowNum, 3).setNumberFormat('0%');
  summarySheet.setRowHeight(totalRowNum, 36);

  // Crisp executive borders & clean borderless canvas outside dashboard
  summarySheet.getRange(headerRow, 1, categories.length + 2, headers.length)
    .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
  summarySheet.getRange(totalRowNum, 1, 1, headers.length)
    .setBorder(true, true, true, true, true, true, '#059669', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  summarySheet.setFrozenRows(headerRow);
  summarySheet.setHiddenGridlines(true);
  try { rosterSheet.setHiddenGridlines(true); } catch (e) { }

  // Balanced symmetrical column widths so all 10 KPI cards & table columns align edge-to-edge
  summarySheet.setColumnWidth(1, 195);
  for (var c = 2; c <= totalCols; c++) {
    summarySheet.setColumnWidth(c, c === 2 ? 128 : (c === 9 ? 132 : 114));
  }

  // Full-Width Executive Column Chart aligned cleanly under the table
  if (categories.length > 0) {
    var chart = summarySheet.newChart()
      .setChartType(Charts.ChartType.COLUMN)
      .addRange(summarySheet.getRange(headerRow, 1, categories.length + 1, 2))
      .setPosition(totalRowNum + 2, 1, 0, 0)
      .setOption('title', title + ' — Students by Level & Program')
      .setOption('legend', { position: 'none' })
      .setOption('colors', ['#059669'])
      .setOption('backgroundColor', '#FFFFFF')
      .setOption('vAxis', { minValue: 0, format: '0', gridlines: { color: '#E2E8F0' }, textStyle: { color: '#475569' } })
      .setOption('hAxis', { textStyle: { bold: true, color: '#0F172A', fontSize: 11 } })
      .setOption('titleTextStyle', { color: '#064E3B', fontSize: 14, bold: true })
      .setOption('width', 1180)
      .setOption('height', 340)
      .build();
    summarySheet.insertChart(chart);
  }

  SpreadsheetApp.flush();
  return {
    ok: true,
    url: ss.getUrl(),
    id: ss.getId(),
    title: title,
    totalStudents: summary.totalStudents || 0
  };
}

/**
 * Pull ALL students directly from Firebase Realtime Database and update the live sheet!
 */
function syncFromFirebase() {
  var students = fetchStudentsFromFirebase_();
  var summary = buildSummaryFromStudents_(students, { branch: 'all', day: 'all' });
  return updateLiveSpreadsheet_(summary, { title: DEFAULT_SHEET_TITLE, includeStudentList: true });
}

function doGet(e) {
  try {
    var result = syncFromFirebase();
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      ok: false,
      error: String(err && err.message ? err.message : err)
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    var payload = (e && e.postData && e.postData.contents) ? JSON.parse(e.postData.contents) : {};
    var summary = payload.summary;
    // Always prefer fresh Firebase data when requested or when summary is missing
    if (!summary || payload.syncFromFirebase === true) {
      var students = fetchStudentsFromFirebase_();
      summary = buildSummaryFromStudents_(students, (summary && summary.filters) || { branch: 'all', day: 'all' });
    }
    var result = updateLiveSpreadsheet_(summary, {
      title: payload.title || DEFAULT_SHEET_TITLE,
      sheetId: payload.sheetId || LIVE_SHEET_ID,
      dateStr: payload.dateStr,
      includeStudentList: payload.includeStudentList !== false
    });
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      ok: false,
      error: String(err && err.message ? err.message : err)
    })).setMimeType(ContentService.MimeType.JSON);
  }
}
