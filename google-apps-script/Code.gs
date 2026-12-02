/**
 * AAA Robotics - Executive Google Sheets Generator
 * Creates a professionally designed Google Sheet titled "សៀវភៅបញ្ជីឈ្មោះសិស្ស"
 * directly inside your Google Drive with:
 *   - Sheet 1 ("សរុបចំនួនសិស្ស"): Executive banner, KPI cards (Total, Level 01, 02, 03, AI, 3D),
 *     styled breakdown table with live =SUM() formulas, and an embedded Column Chart.
 *   - Sheet 2 ("បញ្ជីឈ្មោះសិស្ស"): Full student directory with frozen dark header,
 *     built-in Filter, color-coded level badges, zebra striping, and auto-fit columns.
 *
 * ONE-TIME SETUP (~60 seconds):
 * 1. Go to https://script.new
 * 2. Delete everything and paste this entire script
 * 3. Click Deploy -> New deployment -> Select type: Web app
 * 4. Execute as: Me | Who has access: Anyone -> Click Deploy -> Authorize
 * 5. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and paste it into the app's "Google Sheets Setup" box (or set GOOGLE_SHEETS_WEBAPP_URL in .env / Vercel).
 */
function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var title = payload.title || 'សៀវភៅបញ្ជីឈ្មោះសិស្ស';
    var summary = payload.summary || {};
    var includeStudentList = payload.includeStudentList !== false;

    var ss = SpreadsheetApp.create(title);
    var summarySheet = ss.getActiveSheet();
    summarySheet.setName('សរុបចំនួនសិស្ស');

    var branches = summary.branches || [];
    var headers = ['Level / Program', 'Total Students', 'Share (%)', 'Saturday', 'Sunday'].concat(branches);
    var totalCols = Math.max(headers.length, 6);
    var dateStr = payload.dateStr || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    var branchLabel = summary.filters && summary.filters.branch !== 'all' ? summary.filters.branch : 'All Branches';
    var dayLabel = summary.filters && summary.filters.day !== 'all' ? summary.filters.day : 'All Days';

    var levelThemes = {
      'Level 01': { bg: '#E0E7FF', fg: '#3730A3', accent: '#4F46E5' },
      'Level 02': { bg: '#CCFBF1', fg: '#0F766E', accent: '#0D9488' },
      'Level 03': { bg: '#ECFCCB', fg: '#3F6212', accent: '#65A30D' },
      'Level 04': { bg: '#FFE4E6', fg: '#BE123C', accent: '#E11D48' },
      'Level 05': { bg: '#FAE8FF', fg: '#86198F', accent: '#A21CAF' },
      'AI':       { bg: '#DCFCE7', fg: '#15803D', accent: '#16A34A' },
      '3D':       { bg: '#E0F2FE', fg: '#0369A1', accent: '#0284C7' },
      'HTML':     { bg: '#F3E8FF', fg: '#7E22CE', accent: '#9333EA' },
      'Python':   { bg: '#FEF3C7', fg: '#B45309', accent: '#D97706' }
    };

    // 1. EXECUTIVE TITLE BANNER (Row 1)
    summarySheet.getRange(1, 1, 1, totalCols).merge()
      .setValue(title + '   •   AAA ROBOTICS ACADEMY')
      .setBackground('#064E3B').setFontColor('#FFFFFF')
      .setFontFamily('Arial').setFontSize(16).setFontWeight('bold')
      .setHorizontalAlignment('left').setVerticalAlignment('middle');
    summarySheet.setRowHeight(1, 46);

    // 2. METADATA SUBTITLE BAR (Row 2)
    summarySheet.getRange(2, 1, 1, totalCols).merge()
      .setValue('Date: ' + dateStr + '    |    Branch: ' + branchLabel + '    |    Schedule: ' + dayLabel + '    |    Total Students: ' + (summary.totalStudents || 0))
      .setBackground('#ECFDF5').setFontColor('#065F46')
      .setFontFamily('Arial').setFontSize(10).setFontWeight('bold')
      .setHorizontalAlignment('left').setVerticalAlignment('middle');
    summarySheet.setRowHeight(2, 26);
    summarySheet.setRowHeight(3, 12);

    // 3. EXECUTIVE KPI CARDS (Rows 4-5: Total, Level 01, Level 02, Level 03, AI, 3D)
    var counts = summary.countsByLevel || {};
    var kpis = [
      { label: 'TOTAL STUDENTS', val: summary.totalStudents || 0, labelBg: '#0F172A', labelFg: '#FFFFFF', valBg: '#1E293B', valFg: '#FFFFFF' },
      { label: 'LEVEL 01',       val: counts['Level 01'] || 0,    labelBg: '#4F46E5', labelFg: '#FFFFFF', valBg: '#EEF2FF', valFg: '#3730A3' },
      { label: 'LEVEL 02',       val: counts['Level 02'] || 0,    labelBg: '#0D9488', labelFg: '#FFFFFF', valBg: '#F0FDFA', valFg: '#0F766E' },
      { label: 'LEVEL 03',       val: counts['Level 03'] || 0,    labelBg: '#65A30D', labelFg: '#FFFFFF', valBg: '#F7FEE7', valFg: '#3F6212' },
      { label: 'AI PROGRAM',     val: counts['AI'] || 0,          labelBg: '#16A34A', labelFg: '#FFFFFF', valBg: '#F0FDF4', valFg: '#15803D' },
      { label: '3D PROGRAM',     val: counts['3D'] || 0,          labelBg: '#0284C7', labelFg: '#FFFFFF', valBg: '#F0F9FF', valFg: '#0369A1' }
    ];
    summarySheet.setRowHeight(4, 24);
    summarySheet.setRowHeight(5, 38);
    for (var k = 0; k < kpis.length; k++) {
      var col = k + 1;
      summarySheet.getRange(4, col)
        .setValue(kpis[k].label)
        .setBackground(kpis[k].labelBg).setFontColor(kpis[k].labelFg)
        .setFontFamily('Arial').setFontSize(9).setFontWeight('bold')
        .setHorizontalAlignment('center').setVerticalAlignment('middle');
      summarySheet.getRange(5, col)
        .setValue(kpis[k].val)
        .setBackground(kpis[k].valBg).setFontColor(kpis[k].valFg)
        .setFontFamily('Arial').setFontSize(18).setFontWeight('bold')
        .setHorizontalAlignment('center').setVerticalAlignment('middle');
    }
    summarySheet.getRange(4, 1, 2, kpis.length)
      .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
    summarySheet.setRowHeight(6, 14);

    // 4. BREAKDOWN TABLE HEADER (Row 7)
    var headerRow = 7;
    summarySheet.getRange(headerRow, 1, 1, headers.length).setValues([headers])
      .setBackground('#0F172A').setFontColor('#FFFFFF')
      .setFontFamily('Arial').setFontSize(10).setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    summarySheet.getRange(headerRow, 1).setHorizontalAlignment('left');
    summarySheet.setRowHeight(headerRow, 32);

    var categories = summary.categories || [];
    var dataStartRow = headerRow + 1;
    var dataRows = categories.map(function(cat) {
      var bCols = branches.map(function(b) { return (cat.byBranch && cat.byBranch[b]) || 0; });
      return [cat.label, cat.count, (cat.percentage || 0) + '%', cat.saturdayCount || 0, cat.sundayCount || 0].concat(bCols);
    });

    if (dataRows.length > 0) {
      var dataRange = summarySheet.getRange(dataStartRow, 1, dataRows.length, headers.length);
      dataRange.setValues(dataRows)
        .setFontFamily('Arial').setFontSize(10)
        .setHorizontalAlignment('center').setVerticalAlignment('middle');

      for (var i = 0; i < dataRows.length; i++) {
        var r = dataStartRow + i;
        summarySheet.setRowHeight(r, 28);
        var rowBg = (i % 2 === 1) ? '#F8FAFC' : '#FFFFFF';
        summarySheet.getRange(r, 1, 1, headers.length).setBackground(rowBg);

        var lbl = dataRows[i][0];
        var theme = levelThemes[lbl] || { bg: '#F1F5F9', fg: '#334155' };
        summarySheet.getRange(r, 1)
          .setBackground(theme.bg).setFontColor(theme.fg)
          .setFontWeight('bold').setHorizontalAlignment('left');
        summarySheet.getRange(r, 2).setFontWeight('bold').setFontSize(11).setFontColor('#0F172A');
        summarySheet.getRange(r, 4).setFontColor('#2563EB').setFontWeight('bold');
        summarySheet.getRange(r, 5).setFontColor('#DB2777').setFontWeight('bold');
      }
    }

    // 5. LIVE FORMULA TOTAL ROW
    var totalRowNum = dataStartRow + dataRows.length;
    var lastDataRow = Math.max(dataStartRow, totalRowNum - 1);
    var colLetter = function(colIdx) {
      var n = colIdx;
      var s = '';
      while (n > 0) {
        var rem = (n - 1) % 26;
        s = String.fromCharCode(65 + rem) + s;
        n = Math.floor((n - 1) / 26);
      }
      return s;
    };

    var totalRowValues = ['TOTAL ENROLLED'];
    for (var tc = 2; tc <= headers.length; tc++) {
      if (tc === 3) {
        totalRowValues.push((summary.totalStudents || 0) > 0 ? '100%' : '0%');
      } else {
        var letter = colLetter(tc);
        totalRowValues.push(dataRows.length > 0 ? '=SUM(' + letter + dataStartRow + ':' + letter + lastDataRow + ')' : 0);
      }
    }

    summarySheet.getRange(totalRowNum, 1, 1, headers.length).setValues([totalRowValues])
      .setBackground('#D1FAE5').setFontColor('#064E3B')
      .setFontFamily('Arial').setFontSize(11).setFontWeight('bold')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    summarySheet.getRange(totalRowNum, 1).setHorizontalAlignment('left');
    summarySheet.setRowHeight(totalRowNum, 34);

    // Table Borders, Freeze Header & Auto Column Widths
    summarySheet.getRange(headerRow, 1, dataRows.length + 2, headers.length)
      .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
    summarySheet.setFrozenRows(headerRow);
    summarySheet.setHiddenGridlines(false);
    for (var c = 1; c <= totalCols; c++) {
      summarySheet.autoResizeColumn(c);
      var curW = summarySheet.getColumnWidth(c);
      summarySheet.setColumnWidth(c, Math.max(curW + 24, c === 1 ? 185 : 120));
    }

    // 6. EMBEDDED PROFESSIONAL COLUMN CHART
    if (dataRows.length > 0) {
      var chart = summarySheet.newChart()
        .setChartType(Charts.ChartType.COLUMN)
        .addRange(summarySheet.getRange(headerRow, 1, dataRows.length + 1, 2))
        .setPosition(totalRowNum + 2, 1, 0, 0)
        .setOption('title', title + ' — Students by Level & Program')
        .setOption('legend', { position: 'none' })
        .setOption('colors', ['#059669'])
        .setOption('vAxis', { minValue: 0, format: '0', gridlines: { color: '#E2E8F0' } })
        .setOption('hAxis', { textStyle: { bold: true, color: '#1E293B' } })
        .setOption('titleTextStyle', { color: '#064E3B', fontSize: 13, bold: true })
        .setOption('width', 680)
        .setOption('height', 320)
        .build();
      summarySheet.insertChart(chart);
    }

    // 7. SHEET 2: DETAILED STUDENT DIRECTORY
    if (includeStudentList) {
      var rosterSheet = ss.insertSheet('បញ្ជីឈ្មោះសិស្ស');
      var rHeaders = ['No.', 'Student ID', 'Student Name', 'Level / Program', 'Branch', 'Schedule Day', 'Session', 'Email'];

      rosterSheet.getRange(1, 1, 1, rHeaders.length).merge()
        .setValue(title + '   •   បញ្ជីឈ្មោះសិស្សលម្អិត (STUDENT DIRECTORY)')
        .setBackground('#0F172A').setFontColor('#FFFFFF')
        .setFontFamily('Arial').setFontSize(14).setFontWeight('bold')
        .setHorizontalAlignment('left').setVerticalAlignment('middle');
      rosterSheet.setRowHeight(1, 42);

      rosterSheet.getRange(2, 1, 1, rHeaders.length).merge()
        .setValue('Total Students: ' + (summary.totalStudents || 0) + '    |    Branch: ' + branchLabel + '    |    Schedule: ' + dayLabel + '    |    Date: ' + dateStr)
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

      var rosterRows = [];
      categories.forEach(function(cat) {
        (cat.students || []).forEach(function(s) {
          rosterRows.push([
            rosterRows.length + 1,
            s.id || '',
            s.name || '',
            cat.label,
            s.branch || 'Funmall',
            s.department || 'Saturday',
            s.session || 'Session 1',
            s.email || ''
          ]);
        });
      });

      if (rosterRows.length > 0) {
        rosterSheet.getRange(5, 1, rosterRows.length, rHeaders.length).setValues(rosterRows)
          .setFontFamily('Arial').setFontSize(10).setVerticalAlignment('middle');

        for (var j = 0; j < rosterRows.length; j++) {
          var rr = 5 + j;
          rosterSheet.setRowHeight(rr, 27);
          rosterSheet.getRange(rr, 1, 1, rHeaders.length).setBackground((j % 2 === 1) ? '#F8FAFC' : '#FFFFFF');
          rosterSheet.getRange(rr, 1, 1, 2).setHorizontalAlignment('center');
          rosterSheet.getRange(rr, 2).setFontWeight('bold').setFontColor('#2563EB');
          rosterSheet.getRange(rr, 3).setFontWeight('bold').setFontColor('#0F172A');
          var t = levelThemes[rosterRows[j][3]] || { bg: '#F1F5F9', fg: '#334155' };
          rosterSheet.getRange(rr, 4).setBackground(t.bg).setFontColor(t.fg).setFontWeight('bold').setHorizontalAlignment('center');
          rosterSheet.getRange(rr, 5, 1, 3).setHorizontalAlignment('center');
          rosterSheet.getRange(rr, 6).setFontWeight('bold').setFontColor(rosterRows[j][5] === 'Sunday' ? '#DB2777' : '#2563EB');
        }
        rosterSheet.getRange(4, 1, rosterRows.length + 1, rHeaders.length).createFilter();
      }

      rosterSheet.getRange(4, 1, Math.max(1, rosterRows.length) + 1, rHeaders.length)
        .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
      rosterSheet.setFrozenRows(4);
      for (var m = 1; m <= rHeaders.length; m++) {
        rosterSheet.autoResizeColumn(m);
        rosterSheet.setColumnWidth(m, Math.max(rosterSheet.getColumnWidth(m) + 22, m === 3 ? 220 : 105));
      }
    }

    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      url: ss.getUrl(),
      id: ss.getId(),
      title: title
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      ok: false,
      error: String(err && err.message ? err.message : err)
    })).setMimeType(ContentService.MimeType.JSON);
  }
}
