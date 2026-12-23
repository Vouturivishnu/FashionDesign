const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

const ALL_CATEGORIES = [
  'Functional Testing',
  'UI/UX Testing',
  'Compatibility Testing',
  'Performance Testing',
  'Security Testing',
  'API Testing',
  'Database Testing',
  'Accessibility Testing',
  'Mobile-Specific Testing',
  'Regression Testing',
  'End-to-End (E2E) Testing',
];

const STATUS_STYLES = {
  PASS: { fill: 'FFD1FAE5', font: 'FF065F46' },
  FAIL: { fill: 'FFFEE2E2', font: 'FF991B1B' },
  SKIPPED: { fill: 'FFFEF3C7', font: 'FF92400E' },
  BLOCKED: { fill: 'FFE0E7FF', font: 'FF3730A3' },
};

function styleHeaderRow(row, bg = 'FF0F172A') {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11, name: 'Calibri' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF334155' } },
      bottom: { style: 'thin', color: { argb: 'FF334155' } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FF334155' } },
    };
  });
}

function addBorders(row) {
  row.eachCell((cell) => {
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };
  });
}

async function generateExcelReport({
  reportPath,
  title = '3D Fashion — Selenium Web E2E Test Analysis Report',
  suiteName = 'Selenium WebDriver (Node.js)',
  metadata = {},
  results = [],
  metrics = [],
}) {
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  const wb = new ExcelJS.Workbook();
  wb.creator = '3D Fashion QA Automation';
  wb.created = new Date();

  const total = results.length;
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const skipped = results.filter((r) => r.status === 'SKIPPED').length;
  const totalMs = results.reduce((acc, r) => acc + (r.durationMs || 0), 0);
  const passRate = total > 0 ? (passed / total) : 0;

  // 1. EXECUTIVE SUMMARY
  const wsSum = wb.addWorksheet('Executive Summary', { views: [{ showGridLines: false }] });
  wsSum.columns = [
    { width: 28 },
    { width: 24 },
    { width: 22 },
    { width: 24 },
  ];

  wsSum.mergeCells('A1:D1');
  const titleCell = wsSum.getCell('A1');
  titleCell.value = title;
  titleCell.font = { size: 18, bold: true, color: { argb: 'FFFFFFFF' }, name: 'Calibri' };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  wsSum.getRow(1).height = 38;

  wsSum.mergeCells('A2:D2');
  const subCell = wsSum.getCell('A2');
  subCell.value = `${suiteName}  |  Generated: ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC`;
  subCell.font = { size: 10, italic: true, color: { argb: 'FF475569' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'center' };
  wsSum.getRow(2).height = 20;

  wsSum.addRow([]);
  const kpiHeader = wsSum.addRow(['KPI Metric', 'Value', 'Benchmark / Target', 'Status']);
  styleHeaderRow(kpiHeader, 'FF1E293B');

  const kpiRows = [
    ['Total Test Cases Executed', total, 'All 11 QA Categories', total > 0 ? 'OK' : 'EMPTY'],
    ['Passed', passed, 'Maximize', 'PASS'],
    ['Failed', failed, '0 Defects', failed === 0 ? 'PASS' : 'FAIL'],
    ['Skipped / Blocked', skipped, '0 on Live Env', skipped === 0 ? 'PASS' : 'SKIPPED'],
    ['Pass Rate', passRate, '>= 90%', passRate >= 0.9 ? 'PASS' : (passRate >= 0.7 ? 'SKIPPED' : 'FAIL')],
    ['Total Execution Time (s)', Number((totalMs / 1000).toFixed(2)), '< 180s', totalMs < 180000 ? 'PASS' : 'SKIPPED'],
  ];

  kpiRows.forEach((vals, idx) => {
    const r = wsSum.addRow(vals);
    r.height = 22;
    if (idx === 4) r.getCell(2).numFmt = '0.0%';
    r.getCell(1).font = { bold: true };
    r.getCell(2).alignment = { horizontal: 'center' };
    r.getCell(3).alignment = { horizontal: 'center' };
    r.getCell(4).alignment = { horizontal: 'center' };
    const st = STATUS_STYLES[vals[3]];
    if (st) {
      r.getCell(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.fill } };
      r.getCell(4).font = { bold: true, color: { argb: st.font } };
    }
    addBorders(r);
  });

  wsSum.addRow([]);
  const envHdr = wsSum.addRow(['Environment Metadata', 'Value', 'Environment Metadata', 'Value']);
  styleHeaderRow(envHdr, 'FF0284C7');
  const metaEntries = Object.entries(metadata);
  for (let i = 0; i < metaEntries.length; i += 2) {
    const left = metaEntries[i] || ['', ''];
    const right = metaEntries[i + 1] || ['', ''];
    const r = wsSum.addRow([left[0], String(left[1]), right[0], String(right[1])]);
    r.getCell(1).font = { bold: true };
    r.getCell(3).font = { bold: true };
    addBorders(r);
  }

  // 2. CATEGORY ANALYSIS
  const wsCat = wb.addWorksheet('Category Analysis');
  wsCat.columns = [
    { header: 'Category', key: 'category', width: 28 },
    { header: 'Total', key: 'total', width: 12 },
    { header: 'Passed', key: 'passed', width: 12 },
    { header: 'Failed', key: 'failed', width: 12 },
    { header: 'Skipped', key: 'skipped', width: 12 },
    { header: 'Pass Rate (%)', key: 'rate', width: 16 },
    { header: 'Total Time (ms)', key: 'ms', width: 18 },
    { header: 'Health Status', key: 'health', width: 16 },
  ];
  styleHeaderRow(wsCat.getRow(1), 'FF1E293B');

  const categoriesPresent = [...new Set([...ALL_CATEGORIES, ...results.map((r) => r.category)])];
  categoriesPresent.forEach((cat) => {
    const rows = results.filter((r) => r.category === cat);
    const p = rows.filter((r) => r.status === 'PASS').length;
    const f = rows.filter((r) => r.status === 'FAIL').length;
    const s = rows.filter((r) => r.status === 'SKIPPED').length;
    const ms = rows.reduce((a, r) => a + (r.durationMs || 0), 0);
    const rate = rows.length > 0 ? p / rows.length : 0;
    const health = rows.length === 0 ? 'SKIPPED' : (f === 0 && s === 0 ? 'PASS' : (f > 0 ? 'FAIL' : 'SKIPPED'));
    const r = wsCat.addRow({ category: cat, total: rows.length, passed: p, failed: f, skipped: s, rate, ms, health });
    r.getCell(6).numFmt = '0.0%';
    ['total', 'passed', 'failed', 'skipped', 'rate', 'ms', 'health'].forEach((k) => {
      r.getCell(k).alignment = { horizontal: 'center', vertical: 'middle' };
    });
    const st = STATUS_STYLES[health];
    if (st) {
      r.getCell('health').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.fill } };
      r.getCell('health').font = { bold: true, color: { argb: st.font } };
    }
    addBorders(r);
  });

  // 3. DETAILED TEST RESULTS
  const wsRes = wb.addWorksheet('Detailed Test Results');
  wsRes.columns = [
    { header: 'Test ID', key: 'id', width: 14 },
    { header: 'Category', key: 'category', width: 24 },
    { header: 'Module / Screen', key: 'module', width: 20 },
    { header: 'Test Case', key: 'title', width: 34 },
    { header: 'Expected Result', key: 'expected', width: 32 },
    { header: 'Actual Result', key: 'actual', width: 36 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Duration (ms)', key: 'durationMs', width: 14 },
    { header: 'Screenshot / Artifact', key: 'screenshot', width: 28 },
    { header: 'Error / Notes', key: 'error', width: 36 },
  ];
  styleHeaderRow(wsRes.getRow(1), 'FF0F172A');
  wsRes.autoFilter = 'A1:J1';
  wsRes.views = [{ state: 'frozen', ySplit: 1 }];

  results.forEach((item) => {
    const r = wsRes.addRow({
      id: item.id,
      category: item.category,
      module: item.module || 'General',
      title: item.title,
      expected: item.expected || '',
      actual: item.actual || '',
      status: item.status,
      durationMs: item.durationMs || 0,
      screenshot: item.screenshot || '',
      error: item.error || '',
    });
    r.alignment = { vertical: 'top', wrapText: true };
    r.getCell('status').alignment = { vertical: 'middle', horizontal: 'center' };
    const st = STATUS_STYLES[item.status] || STATUS_STYLES.SKIPPED;
    r.getCell('status').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.fill } };
    r.getCell('status').font = { bold: true, color: { argb: st.font } };
    r.getCell('durationMs').alignment = { vertical: 'middle', horizontal: 'center' };
    addBorders(r);
  });

  // 4. API & PERFORMANCE METRICS
  if (metrics.length > 0) {
    const wsMet = wb.addWorksheet('Performance & API Metrics');
    wsMet.columns = [
      { header: 'Metric / Endpoint', key: 'name', width: 36 },
      { header: 'Type', key: 'type', width: 16 },
      { header: 'HTTP Status', key: 'statusCode', width: 14 },
      { header: 'Value / Latency', key: 'value', width: 18 },
      { header: 'Unit', key: 'unit', width: 10 },
      { header: 'Threshold', key: 'threshold', width: 16 },
      { header: 'Status', key: 'status', width: 12 },
    ];
    styleHeaderRow(wsMet.getRow(1), 'FF0284C7');
    wsMet.views = [{ state: 'frozen', ySplit: 1 }];

    metrics.forEach((m) => {
      const r = wsMet.addRow(m);
      ['type', 'statusCode', 'value', 'unit', 'threshold', 'status'].forEach((k) => {
        r.getCell(k).alignment = { horizontal: 'center', vertical: 'middle' };
      });
      const st = STATUS_STYLES[m.status];
      if (st) {
        r.getCell('status').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.fill } };
        r.getCell('status').font = { bold: true, color: { argb: st.font } };
      }
      addBorders(r);
    });
  }

  // 5. DEFECT LOG
  const wsDef = wb.addWorksheet('Defect Log');
  wsDef.columns = [
    { header: 'Defect ID', key: 'defectId', width: 14 },
    { header: 'Test ID', key: 'testId', width: 14 },
    { header: 'Category', key: 'category', width: 24 },
    { header: 'Summary', key: 'summary', width: 40 },
    { header: 'Severity', key: 'severity', width: 14 },
    { header: 'Error Details', key: 'details', width: 48 },
    { header: 'Screenshot', key: 'screenshot', width: 30 },
  ];
  styleHeaderRow(wsDef.getRow(1), 'FF991B1B');
  const failedItems = results.filter((r) => r.status === 'FAIL');
  if (failedItems.length === 0) {
    const r = wsDef.addRow({
      defectId: 'N/A',
      testId: '-',
      category: '-',
      summary: 'No defects detected in this run.',
      severity: 'None',
      details: 'All executed checks passed.',
      screenshot: '',
    });
    r.getCell('summary').font = { italic: true, color: { argb: 'FF065F46' } };
    addBorders(r);
  } else {
    failedItems.forEach((f, idx) => {
      const r = wsDef.addRow({
        defectId: `DEF-${String(idx + 1).padStart(3, '0')}`,
        testId: f.id,
        category: f.category,
        summary: f.title,
        severity: f.category === 'Security Testing' ? 'Critical' : 'High',
        details: f.error || f.actual || '',
        screenshot: f.screenshot || '',
      });
      r.alignment = { vertical: 'top', wrapText: true };
      addBorders(r);
    });
  }

  await wb.xlsx.writeFile(reportPath);
  return { reportPath, total, passed, failed, skipped, passRate, totalMs };
}

module.exports = { generateExcelReport, ALL_CATEGORIES };
