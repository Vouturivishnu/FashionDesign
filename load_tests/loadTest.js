const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

const TARGETS = [
  { name: 'Web Frontend Home', url: process.env.WEB_URL || 'http://127.0.0.1:8000/', slaP95Ms: 1000 },
  { name: 'Tailor Portal Page', url: `${process.env.WEB_URL || 'http://127.0.0.1:8000'}/tailor.html`, slaP95Ms: 1000 },
  { name: 'PHP/SQL /api/status', url: `${process.env.API_URL || 'http://127.0.0.1:8765'}/api/status`, slaP95Ms: 500 },
  { name: 'PHP/SQL /api/tailors', url: `${process.env.API_URL || 'http://127.0.0.1:8765'}/api/tailors`, slaP95Ms: 800 },
  { name: 'VTON /api/status', url: `${process.env.VTON_URL || 'http://127.0.0.1:8766'}/api/status`, slaP95Ms: 800 },
];

const STAGES = [
  { label: 'Baseline', concurrency: 5, totalRequests: 15 },
  { label: 'Normal Load', concurrency: 15, totalRequests: 45 },
  { label: 'Peak Load', concurrency: 30, totalRequests: 60 },
];

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(1));
}

async function runStage(target, stage) {
  const latencies = [];
  let errors = 0;
  let bytes = 0;
  let issued = 0;
  const tStart = Date.now();

  async function worker() {
    while (true) {
      const myIdx = issued++;
      if (myIdx >= stage.totalRequests) break;
      const reqStart = Date.now();
      try {
        const res = await fetch(target.url, { signal: AbortSignal.timeout(8000) });
        const buf = await res.arrayBuffer();
        bytes += buf.byteLength;
        latencies.push(Date.now() - reqStart);
        if (!res.ok) errors++;
      } catch {
        latencies.push(Date.now() - reqStart);
        errors++;
      }
    }
  }

  await Promise.all(Array.from({ length: stage.concurrency }, () => worker()));
  const elapsedSec = Math.max((Date.now() - tStart) / 1000, 0.001);
  latencies.sort((a, b) => a - b);

  const avg = latencies.reduce((a, b) => a + b, 0) / Math.max(latencies.length, 1);
  const p50 = percentile(latencies, 50);
  const p95 = percentile(latencies, 95);
  const p99 = percentile(latencies, 99);
  const errorRate = errors / stage.totalRequests;
  const rps = stage.totalRequests / elapsedSec;
  const kbps = (bytes / 1024) / elapsedSec;
  const status = errorRate <= 0.05 && p95 <= target.slaP95Ms ? 'PASS' : 'FAIL';

  return {
    endpoint: target.name,
    url: target.url,
    stage: stage.label,
    concurrency: stage.concurrency,
    requests: stage.totalRequests,
    errors,
    errorRate,
    rps: Number(rps.toFixed(1)),
    minMs: latencies[0] || 0,
    avgMs: Number(avg.toFixed(1)),
    p50Ms: p50,
    p95Ms: p95,
    p99Ms: p99,
    maxMs: latencies[latencies.length - 1] || 0,
    throughputKBps: Number(kbps.toFixed(1)),
    slaP95Ms: target.slaP95Ms,
    status,
  };
}

async function writeExcel(rows) {
  const reportPath = path.join(__dirname, 'reports', '3D_Fashion_Load_Test_Report.xlsx');
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  const wb = new ExcelJS.Workbook();
  wb.creator = '3D Fashion Load Test Runner';

  const wsSum = wb.addWorksheet('Load Test Summary', { views: [{ showGridLines: false }] });
  wsSum.columns = [{ width: 30 }, { width: 20 }, { width: 22 }, { width: 20 }];
  wsSum.mergeCells('A1:D1');
  const title = wsSum.getCell('A1');
  title.value = '3D Fashion — Load & Performance Test Report';
  title.font = { size: 17, bold: true, color: { argb: 'FFFFFFFF' } };
  title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  title.alignment = { vertical: 'middle', horizontal: 'center' };
  wsSum.getRow(1).height = 36;

  wsSum.addRow([]);
  const hdr = wsSum.addRow(['Metric', 'Value', 'Target', 'Status']);
  hdr.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    c.alignment = { horizontal: 'center' };
  });

  const totalReqs = rows.reduce((a, r) => a + r.requests, 0);
  const totalErrs = rows.reduce((a, r) => a + r.errors, 0);
  const passed = rows.filter((r) => r.status === 'PASS').length;
  const maxRps = Math.max(...rows.map((r) => r.rps), 0);
  const avgP95 = rows.reduce((a, r) => a + r.p95Ms, 0) / Math.max(rows.length, 1);

  [
    ['Total Scenarios Executed', rows.length, '15 Stage Runs', 'PASS'],
    ['Total HTTP Requests Issued', totalReqs, '-', 'PASS'],
    ['Total Failed Requests', totalErrs, '< 5%', totalErrs / Math.max(totalReqs, 1) <= 0.05 ? 'PASS' : 'FAIL'],
    ['Peak Throughput (RPS)', Number(maxRps.toFixed(1)), 'Higher is better', 'PASS'],
    ['Average p95 Latency (ms)', Number(avgP95.toFixed(1)), '< 1000ms', avgP95 < 1000 ? 'PASS' : 'FAIL'],
    ['Stages Passing SLA', `${passed} / ${rows.length}`, 'All stages', passed === rows.length ? 'PASS' : 'FAIL'],
  ].forEach((vals) => {
    const r = wsSum.addRow(vals);
    r.getCell(1).font = { bold: true };
    r.getCell(2).alignment = { horizontal: 'center' };
    r.getCell(3).alignment = { horizontal: 'center' };
    r.getCell(4).alignment = { horizontal: 'center' };
    r.getCell(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: vals[3] === 'PASS' ? 'FFD1FAE5' : 'FFFEE2E2' } };
    r.getCell(4).font = { bold: true, color: { argb: vals[3] === 'PASS' ? 'FF065F46' : 'FF991B1B' } };
  });

  const ws = wb.addWorksheet('Stage Metrics');
  ws.columns = [
    { header: 'Endpoint', key: 'endpoint', width: 24 },
    { header: 'Stage', key: 'stage', width: 15 },
    { header: 'Concurrency', key: 'concurrency', width: 13 },
    { header: 'Requests', key: 'requests', width: 11 },
    { header: 'Errors', key: 'errors', width: 9 },
    { header: 'Error %', key: 'errorRate', width: 11 },
    { header: 'RPS', key: 'rps', width: 10 },
    { header: 'Min (ms)', key: 'minMs', width: 11 },
    { header: 'Avg (ms)', key: 'avgMs', width: 11 },
    { header: 'p50 (ms)', key: 'p50Ms', width: 11 },
    { header: 'p95 (ms)', key: 'p95Ms', width: 11 },
    { header: 'p99 (ms)', key: 'p99Ms', width: 11 },
    { header: 'Max (ms)', key: 'maxMs', width: 11 },
    { header: 'KB/s', key: 'throughputKBps', width: 11 },
    { header: 'SLA p95 (ms)', key: 'slaP95Ms', width: 13 },
    { header: 'Status', key: 'status', width: 10 },
  ];
  ws.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  });
  ws.autoFilter = 'A1:P1';
  ws.views = [{ state: 'frozen', ySplit: 1 }];

  rows.forEach((row) => {
    const r = ws.addRow(row);
    r.getCell('errorRate').numFmt = '0.0%';
    r.getCell('status').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: row.status === 'PASS' ? 'FFD1FAE5' : 'FFFEE2E2' } };
    r.getCell('status').font = { bold: true, color: { argb: row.status === 'PASS' ? 'FF065F46' : 'FF991B1B' } };
    r.eachCell((c, col) => {
      if (col > 2) c.alignment = { horizontal: 'center' };
    });
  });

  await wb.xlsx.writeFile(reportPath);
  return reportPath;
}

async function main() {
  console.log('====================================================');
  console.log(' 3D Fashion — Load & Performance Test Suite');
  console.log('====================================================\n');
  const rows = [];
  for (const target of TARGETS) {
    for (const stage of STAGES) {
      const res = await runStage(target, stage);
      rows.push(res);
      console.log(`  [${res.status}] ${res.endpoint} | ${res.stage} (c=${res.concurrency}) → RPS=${res.rps}, p95=${res.p95Ms}ms, err=${(res.errorRate * 100).toFixed(1)}%`);
    }
  }
  const out = await writeExcel(rows);
  console.log(`\n EXCEL REPORT: ${out}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
