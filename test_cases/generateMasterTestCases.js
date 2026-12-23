const path = require('path');
const ExcelJS = require('exceljs');

const CASES = [
  // 1. Functional Testing
  ['TC-FUNC-01', 'Functional Testing', 'Web / Android', 'Auth', 'Sign up new customer account with valid details', 'High', 'Name, email, 10-digit phone, password >= 6 chars', 'Account created, JWT issued, Home dashboard opens', 'Automated (Selenium/Appium)'],
  ['TC-FUNC-02', 'Functional Testing', 'Web / Android', 'Auth', 'Sign in with existing valid credentials', 'High', 'Valid email, phone, password', 'Login succeeds and session persists', 'Automated (Selenium/Appium)'],
  ['TC-FUNC-03', 'Functional Testing', 'Web / Android', 'Auth', 'Reject duplicate email signup', 'Medium', 'Already registered email', 'HTTP 409 error shown; prompts Sign In', 'Automated (API)'],
  ['TC-FUNC-04', 'Functional Testing', 'Web / Android', 'Home', 'Display saved projects & tailor orders count', 'Medium', 'Authenticated user', 'Overview KPIs match database counts', 'Manual / E2E'],
  ['TC-FUNC-05', 'Functional Testing', 'Web / Android', 'Colour Advisor', 'Capture/upload photo & compute skin-tone season', 'High', 'Clear face portrait', 'Returns ITA°, undertone, depth & recommended hex palette', 'Manual / E2E'],
  ['TC-FUNC-06', 'Functional Testing', 'Web', '3D Studio', 'Switch between 11 silhouettes & 12 PBR fabrics', 'High', '3D Studio active', 'Mesh updates live with material texture and color zones', 'Manual / Selenium'],
  ['TC-FUNC-07', 'Functional Testing', 'Web / Android', '3D Studio', 'Save 3D garment design to backend', 'High', 'Title, garment, fabric, colors', 'Design saved and visible in Saved Designs', 'Automated (API)'],
  ['TC-FUNC-08', 'Functional Testing', 'Web / Android', 'Try-On Studio', 'Run Virtual Try-On in Fast Preview mode', 'High', 'Person photo + catalog garment', 'Pose-warped garment renders cleanly on person', 'Automated / Manual'],
  ['TC-FUNC-09', 'Functional Testing', 'Web / Android', 'Try-On Studio', 'Remove Photo (x) and Restore removed photos', 'Medium', 'Gallery photo card', 'Photo hidden persistently in vton_hidden_photos.json and restored cleanly', 'Automated (API/UI)'],
  ['TC-FUNC-10', 'Functional Testing', 'Web / Android', 'Tailor Dispatch', 'Submit bespoke order with measurements & INR price', 'High', 'Selected tailor + design + fit', 'Order created with status "Sent to Tailor"', 'Automated (E2E)'],
  ['TC-FUNC-11', 'Functional Testing', 'Web / Android', 'Tailor Portal', 'Advance order stage (Cutting → Stitching → QC → Dispatched)', 'High', 'Tailor workshop logged in', 'Status updates and syncs to customer history', 'Automated (API/E2E)'],

  // 2. UI/UX Testing
  ['TC-UI-01', 'UI/UX Testing', 'Web', 'Branding', 'Verify app name shows "3D Fashion" across all headers/titles', 'Medium', 'Open / and /tailor.html', 'Title & headers consistently display "3D Fashion"', 'Automated (Selenium)'],
  ['TC-UI-02', 'UI/UX Testing', 'Web / Android', 'Theme', 'Verify dark studio palette contrast & typography consistency', 'Medium', 'All screens', 'Readable white/slate text on #090b0f background', 'Manual'],
  ['TC-UI-03', 'UI/UX Testing', 'Web', 'Auth Screen', 'Verify clean User / Tailor portal switcher placement', 'Medium', 'Landing page', 'Clear toggle between User and Tailor portals', 'Automated (Selenium)'],
  ['TC-UI-04', 'UI/UX Testing', 'Web / Android', 'Try-On Studio', 'Verify clear mode labels (Fast Preview vs Full Quality AI)', 'Medium', 'Try-On Studio', 'User sees expected CPU runtime (~8s vs ~20 min)', 'Manual'],
  ['TC-UI-05', 'UI/UX Testing', 'Android', 'HomeScreen', 'Verify cards align cleanly with no text truncation', 'Medium', 'Home screen', 'All cards fit cleanly within viewport width', 'Automated (Appium)'],
  ['TC-UI-06', 'UI/UX Testing', 'Web / Android', 'Tailor Pricing', 'Verify pricing currency shows Indian Rupees (INR ₹)', 'High', 'Select Tailor screen', 'All fees display ₹ and scale by design module', 'Manual / E2E'],

  // 3. Compatibility Testing
  ['TC-COMPAT-01', 'Compatibility Testing', 'Web', 'Responsive', 'Render cleanly on Desktop 1920x1080', 'High', 'Chrome / Edge', 'No horizontal overflow or clipped buttons', 'Automated (Selenium)'],
  ['TC-COMPAT-02', 'Compatibility Testing', 'Web', 'Responsive', 'Render cleanly on Laptop 1366x768', 'High', 'Chrome / Edge', 'All controls visible and usable', 'Automated (Selenium)'],
  ['TC-COMPAT-03', 'Compatibility Testing', 'Web', 'Responsive', 'Render cleanly on Tablet 768x1024', 'Medium', 'Chrome / Edge', 'Grid collapses smoothly without overlap', 'Automated (Selenium)'],
  ['TC-COMPAT-04', 'Compatibility Testing', 'Web', 'Responsive', 'Render cleanly on Mobile 390x844', 'High', 'Chrome / Edge', 'Single-column layout, zero horizontal scroll', 'Automated (Selenium)'],
  ['TC-COMPAT-05', 'Compatibility Testing', 'Web', 'Cross-Browser', 'Verify functionality in Google Chrome & Microsoft Edge', 'High', 'Latest versions', 'Consistent WebGL2 rendering & API flows', 'Manual / Selenium'],
  ['TC-COMPAT-06', 'Compatibility Testing', 'Android', 'OS Versions', 'Verify app launch on Android 11, 12, 13, 14', 'High', 'Emulator / Device', 'App launches without permission or UI crash', 'Manual / Appium'],

  // 4. Performance Testing
  ['TC-PERF-01', 'Performance Testing', 'Web', 'Landing Page', 'Initial page load wall time < 5000ms', 'High', 'Localhost Vite server', 'DOMContentLoaded < 3000ms, Wall < 5000ms', 'Automated (Selenium)'],
  ['TC-PERF-02', 'Performance Testing', 'API', 'PHP/SQL', 'GET /api/status latency p95 < 500ms under 30 concurrent users', 'High', 'Load test runner', 'Error rate < 5%, p95 < 500ms', 'Automated (Load Test)'],
  ['TC-PERF-03', 'Performance Testing', 'API', 'PHP/SQL', 'GET /api/tailors latency p95 < 800ms under 30 concurrent users', 'High', 'Load test runner', 'Error rate < 5%, p95 < 800ms', 'Automated (Load Test)'],
  ['TC-PERF-04', 'Performance Testing', 'API', 'FASHN VTON', 'GET /api/status latency p95 < 800ms under 30 concurrent users', 'Medium', 'Load test runner', 'Error rate < 5%, p95 < 800ms', 'Automated (Load Test)'],
  ['TC-PERF-05', 'Performance Testing', 'Web', 'Tailor Portal', 'Tailor page load under 1000ms p95', 'Medium', 'Load test runner', 'Fast static delivery, zero errors', 'Automated (Load Test)'],
  ['TC-PERF-06', 'Performance Testing', 'Android', 'Lifecycle', 'Cold start launch time < 4000ms', 'High', 'Android device', 'AuthScreen interactive within 4s', 'Automated (Appium)'],

  // 5. Security Testing
  ['TC-SEC-01', 'Security Testing', 'API', 'Auth Control', 'Block unauthenticated GET /api/tailor/orders', 'Critical', 'No Bearer token', 'HTTP 401/403 returned', 'Automated (Selenium)'],
  ['TC-SEC-02', 'Security Testing', 'API', 'SQL Injection', 'Reject SQLi payloads on login endpoint', 'Critical', "' OR '1'='1", 'HTTP 400/401, no SQL error leak', 'Automated (Selenium)'],
  ['TC-SEC-03', 'Security Testing', 'API', 'Path Traversal', 'Block ../../etc/passwd on /api/delete-image', 'Critical', 'Malicious ref path', 'HTTP 4xx rejection, no file touched', 'Automated (Selenium)'],
  ['TC-SEC-04', 'Security Testing', 'API', 'CORS', 'Verify CORS headers configured cleanly', 'Medium', 'GET /api/status', 'Access-Control-Allow-Origin header present', 'Automated (Selenium)'],
  ['TC-SEC-05', 'Security Testing', 'Database', 'Passwords', 'Verify passwords stored as bcrypt hashes', 'Critical', 'users & tailor_accounts', 'No plaintext passwords stored', 'Code/DB Audit'],
  ['TC-SEC-06', 'Security Testing', 'Web', 'XSS', 'Sanitize script tags in design titles & tailor notes', 'High', '<script>alert(1)</script>', 'Rendered as escaped text, never executes', 'Manual'],

  // 6. API Testing
  ['TC-API-01', 'API Testing', 'Backend', 'Health', 'GET /api/status returns ok=true & db_driver', 'High', 'No auth', 'HTTP 200 JSON', 'Automated (Selenium)'],
  ['TC-API-02', 'API Testing', 'VTON', 'Health', 'GET /api/status returns ready_for_inference=true', 'High', 'No auth', 'HTTP 200 JSON with prewarm=ready', 'Automated (Selenium)'],
  ['TC-API-03', 'API Testing', 'VTON', 'Catalog', 'GET /api/data returns catalog garments array', 'High', 'No auth', 'HTTP 200 with non-empty garments list', 'Automated (Selenium)'],
  ['TC-API-04', 'API Testing', 'Backend', 'Auth', 'POST /api/auth/signup returns JWT token', 'High', 'Valid payload', 'HTTP 200 with token and user object', 'Automated (Selenium)'],
  ['TC-API-05', 'API Testing', 'Backend', 'Designs', 'POST /api/designs creates garment design', 'High', 'Bearer token + JSON', 'HTTP 200 with created design ID', 'Automated (Selenium)'],
  ['TC-API-06', 'API Testing', 'Backend', 'Tailors', 'GET /api/tailors lists workshops', 'High', 'Bearer token', 'HTTP 200 with tailors array', 'Automated (Selenium)'],

  // 7. Database Testing
  ['TC-DB-01', 'Database Testing', 'SQLite/MySQL', 'Designs', 'Created design persists and appears in GET /api/designs', 'High', 'Round-trip API check', 'Exact title, fabric, and ID persisted', 'Automated (Selenium)'],
  ['TC-DB-02', 'Database Testing', 'SQLite/MySQL', 'Tailors', 'New tailor signup syncs into customer tailors directory', 'High', 'POST /api/tailor/auth/signup', 'Workshop appears in GET /api/tailors', 'Automated (Selenium)'],
  ['TC-DB-03', 'Database Testing', 'SQLite/MySQL', 'Cleanup', 'DELETE /api/designs/{id} removes row permanently', 'High', 'Valid design ID', 'Row absent in subsequent query', 'Automated (Selenium)'],
  ['TC-DB-04', 'Database Testing', 'SQLite/MySQL', 'Schema', 'Verify all 8 tables exist (users, tailor_accounts, tailors, designs, orders, vton_items, color_analyses, notifications)', 'High', 'schema.sql', 'All tables created with indexes', 'Manual / Audit'],

  // 8. Accessibility Testing
  ['TC-A11Y-01', 'Accessibility Testing', 'Web', 'Document', 'Verify html lang="en" and descriptive page title', 'Medium', 'Landing page', 'lang="en" and title includes "3D Fashion"', 'Automated (Selenium)'],
  ['TC-A11Y-02', 'Accessibility Testing', 'Web', 'Forms', 'Verify all form inputs have <label for="..."> bindings', 'High', 'Auth form', 'At least 3 associated labels present', 'Automated (Selenium)'],
  ['TC-A11Y-03', 'Accessibility Testing', 'Web', 'ARIA', 'Verify role switcher has aria-label', 'Medium', 'Auth form', 'aria-label="Select Portal"', 'Automated (Selenium)'],
  ['TC-A11Y-04', 'Accessibility Testing', 'Android', 'Touch Targets', 'Verify interactive buttons meet >=44x44dp touch area', 'Medium', 'HomeScreen / AuthScreen', 'Comfortable tap targets on mobile', 'Automated (Appium)'],

  // 9. Mobile-Specific Testing
  ['TC-MOB-01', 'Mobile-Specific Testing', 'Android', 'Validation', 'Phone must start with 6, 7, 8, or 9 (else "wrong number")', 'High', 'Input 5123456789', 'Validation error displayed', 'Automated (Appium)'],
  ['TC-MOB-02', 'Mobile-Specific Testing', 'Android', 'Validation', 'Phone must contain exactly 10 digits', 'High', 'Input 98765', 'Blocks submission with error', 'Automated (Appium)'],
  ['TC-MOB-03', 'Mobile-Specific Testing', 'Android', 'Connectivity', 'ServerHostModal configures LAN IP (fixes 10.0.2.2 error)', 'High', 'Physical device on Wi-Fi', 'Connects cleanly to PHP/SQL backend', 'Automated (Appium)'],
  ['TC-MOB-04', 'Mobile-Specific Testing', 'Android', 'Lifecycle', 'Background app for 3s & resume retains session state', 'High', 'Logged in user', 'No logout or crash on resume', 'Automated (Appium)'],
  ['TC-MOB-05', 'Mobile-Specific Testing', 'Android', 'Gestures', 'Smooth scroll/swipe gestures & keyboard dismissal', 'Medium', 'TryOnScreen', 'No stuck scroll or keyboard overlap', 'Automated (Appium)'],
  ['TC-MOB-06', 'Mobile-Specific Testing', 'Android', 'Permissions', 'CAMERA & READ_MEDIA_IMAGES prompt gracefully', 'High', 'First launch', 'No crash if denied', 'Manual / Appium'],

  // 10. Regression Testing
  ['TC-REG-01', 'Regression Testing', 'Web', 'Auth Screen', 'Confirm "Fill Demo" button remains removed', 'High', 'Landing page', 'Text "Fill Demo" absent', 'Automated (Selenium)'],
  ['TC-REG-02', 'Regression Testing', 'Web', 'Auth Screen', 'Confirm Google Sign-In button remains removed', 'High', 'Landing page', 'No Google login button', 'Automated (Selenium)'],
  ['TC-REG-03', 'Regression Testing', 'Web', 'Auth Screen', 'Confirm User / Tailor portal switcher links to /tailor.html', 'High', 'Landing page', 'Tailor button navigates to Tailor Portal', 'Automated (Selenium)'],
  ['TC-REG-04', 'Regression Testing', 'Web / Android', 'Try-On', 'Confirm zero black armpit dot on model.webp + garment_polo.jpg', 'Critical', 'Fast Preview try-on', '0 dark pixels (<70 lum) in armpit box', 'Verified Live'],
  ['TC-REG-05', 'Regression Testing', 'Web / Android', 'Try-On', 'Confirm close-up passport portrait has no bottom blue arch', 'High', 'Passport photo try-on', 'Clean upper-body edge-to-edge warp', 'Verified Live'],

  // 11. End-to-End (E2E) Testing
  ['TC-E2E-01', 'End-to-End (E2E) Testing', 'Web', 'Full User Flow', 'User signs in → Home Dashboard → Try-On Studio', 'Critical', 'Live browser', 'Seamless navigation with active session', 'Automated (Selenium)'],
  ['TC-E2E-02', 'End-to-End (E2E) Testing', 'Web', 'Full Tailor Flow', 'Open /tailor.html → Tailor logs in → Dashboard active', 'Critical', 'Live browser', 'Tailor dashboard displays workshop tag & queue', 'Automated (Selenium)'],
  ['TC-E2E-03', 'End-to-End (E2E) Testing', 'Android', 'Full Mobile Flow', 'Auth → Home → Advisor → 3D Studio → Try-On → Tailor Order', 'Critical', 'Appium + Emulator', 'Complete journey succeeds end-to-end', 'Automated (Appium)'],
  ['TC-E2E-04', 'End-to-End (E2E) Testing', 'Cross-Platform', 'Web ↔ Android Sync', 'Design created on Web appears on Android & Tailor Portal', 'Critical', 'Shared PHP/SQL DB', 'Consistent state across all platforms', 'Manual / E2E'],
];

async function main() {
  const outPath = path.join(__dirname, '3D_Fashion_Master_Test_Cases.xlsx');
  const wb = new ExcelJS.Workbook();
  wb.creator = '3D Fashion QA Team';

  const wsSum = wb.addWorksheet('Summary Dashboard', { views: [{ showGridLines: false }] });
  wsSum.columns = [{ width: 30 }, { width: 16 }, { width: 18 }, { width: 22 }];
  wsSum.mergeCells('A1:D1');
  const t = wsSum.getCell('A1');
  t.value = '3D Fashion — Master QA Test Cases (All 11 Categories)';
  t.font = { size: 17, bold: true, color: { argb: 'FFFFFFFF' } };
  t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  t.alignment = { vertical: 'middle', horizontal: 'center' };
  wsSum.getRow(1).height = 36;

  wsSum.addRow([]);
  const hdr = wsSum.addRow(['Testing Category', 'Test Count', '% of Total', 'Coverage Type']);
  hdr.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    c.alignment = { horizontal: 'center' };
  });

  const cats = [...new Set(CASES.map((c) => c[1]))];
  const lastRow = CASES.length + 1;
  cats.forEach((cat, idx) => {
    const r = wsSum.addRow([
      cat,
      { formula: `COUNTIF('All Test Cases'!B2:B${lastRow}, A${idx + 4})` },
      { formula: `B${idx + 4}/B${cats.length + 4}` },
      cat === 'Mobile-Specific Testing' ? 'Appium (Android)' : (cat === 'Performance Testing' ? 'Load Test + Selenium' : 'Selenium + Appium + API'),
    ]);
    r.getCell(2).alignment = { horizontal: 'center' };
    r.getCell(3).numFmt = '0.0%';
    r.getCell(3).alignment = { horizontal: 'center' };
    r.getCell(4).alignment = { horizontal: 'center' };
  });

  const totRow = wsSum.addRow([
    'TOTAL TEST CASES',
    { formula: `SUM(B4:B${cats.length + 3})` },
    { formula: `SUM(C4:C${cats.length + 3})` },
    '11 / 11 Categories Covered',
  ]);
  totRow.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0284C7' } };
    c.alignment = { horizontal: 'center' };
  });
  totRow.getCell(3).numFmt = '0.0%';

  const ws = wb.addWorksheet('All Test Cases');
  ws.columns = [
    { header: 'Test ID', width: 14 },
    { header: 'Category', width: 25 },
    { header: 'Platform', width: 16 },
    { header: 'Module', width: 16 },
    { header: 'Test Case Description', width: 46 },
    { header: 'Priority', width: 11 },
    { header: 'Preconditions / Input', width: 28 },
    { header: 'Expected Result', width: 40 },
    { header: 'Execution Type', width: 24 },
  ];
  ws.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  });
  ws.autoFilter = 'A1:I1';
  ws.views = [{ state: 'frozen', ySplit: 1 }];

  CASES.forEach((row) => {
    const r = ws.addRow(row);
    r.alignment = { vertical: 'top', wrapText: true };
    r.getCell(6).alignment = { horizontal: 'center', vertical: 'middle' };
    if (row[5] === 'Critical') {
      r.getCell(6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
      r.getCell(6).font = { bold: true, color: { argb: 'FF991B1B' } };
    } else if (row[5] === 'High') {
      r.getCell(6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
      r.getCell(6).font = { bold: true, color: { argb: 'FF92400E' } };
    }
  });

  await wb.xlsx.writeFile(outPath);
  console.log(`Generated ${outPath} with ${CASES.length} test cases across ${cats.length} categories.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
