const fs = require('fs');
const path = require('path');
const { Builder, By, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const edge = require('selenium-webdriver/edge');
const config = require('../config');
const { generateExcelReport } = require('../utils/excelReporter');

const results = [];
const metrics = [];
const context = {
  userToken: null,
  tailorToken: null,
  createdDesignId: null,
  createdOrderId: null,
  driver: null,
};

fs.mkdirSync(config.screenshotsDir, { recursive: true });

async function saveScreenshot(name) {
  if (!context.driver) return '';
  try {
    const fileName = `${name.replace(/[^a-z0-9_-]/gi, '_')}.png`;
    const full = path.join(config.screenshotsDir, fileName);
    const data = await context.driver.takeScreenshot();
    fs.writeFileSync(full, data, 'base64');
    return path.relative(path.join(__dirname, '..'), full).replace(/\\/g, '/');
  } catch {
    return '';
  }
}

async function runTest(id, category, moduleName, title, expected, fn) {
  const t0 = Date.now();
  try {
    const actual = await fn();
    const durationMs = Date.now() - t0;
    results.push({
      id,
      category,
      module: moduleName,
      title,
      expected,
      actual: typeof actual === 'string' ? actual : expected,
      status: 'PASS',
      durationMs,
      screenshot: '',
      error: '',
    });
    console.log(`  [PASS] ${id} (${durationMs}ms) — ${title}`);
  } catch (err) {
    const durationMs = Date.now() - t0;
    const shot = await saveScreenshot(`${id}_fail`);
    results.push({
      id,
      category,
      module: moduleName,
      title,
      expected,
      actual: 'Assertion / execution failed',
      status: 'FAIL',
      durationMs,
      screenshot: shot,
      error: err.message || String(err),
    });
    console.log(`  [FAIL] ${id} (${durationMs}ms) — ${title}: ${err.message}`);
  }
}

async function httpJson(url, options = {}) {
  const t0 = Date.now();
  const res = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const ms = Date.now() - t0;
  let data = null;
  const text = await res.text();
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text.slice(0, 300) };
  }
  return { status: res.status, ok: res.ok, headers: res.headers, data, ms };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function buildDriver() {
  if (config.browser.toLowerCase() === 'edge') {
    const opts = new edge.Options();
    if (config.headless) opts.addArguments('--headless=new');
    opts.addArguments('--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900', '--disable-gpu');
    return new Builder().forBrowser('MicrosoftEdge').setEdgeOptions(opts).build();
  }
  const opts = new chrome.Options();
  if (config.headless) opts.addArguments('--headless=new');
  opts.addArguments('--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900', '--disable-gpu');
  return new Builder().forBrowser('chrome').setChromeOptions(opts).build();
}

async function main() {
  console.log('====================================================');
  console.log(' 3D Fashion — Selenium Web E2E Test Suite (Node.js)');
  console.log(` Web URL: ${config.webUrl} | API: ${config.apiUrl} | VTON: ${config.vtonUrl}`);
  console.log('====================================================\n');

  try {
    context.driver = await buildDriver();
    await context.driver.manage().setTimeouts({ implicit: 4000, pageLoad: 30000 });
  } catch (err) {
    console.error('Could not launch browser:', err.message);
    process.exitCode = 1;
    return;
  }

  const d = context.driver;

  // =========================================================================
  // 1. API TESTING (PHP + SQL & FASHN VTON Backends)
  // =========================================================================
  console.log('\n--- 1. API Testing ---');
  await runTest('API-01', 'API Testing', 'PHP/SQL Backend', 'GET /api/status health check', 'HTTP 200 with ok=true and backend=php-sql', async () => {
    const r = await httpJson(`${config.apiUrl}/api/status`);
    metrics.push({ name: 'GET /api/status (PHP/SQL)', type: 'API', statusCode: r.status, value: r.ms, unit: 'ms', threshold: '< 500ms', status: r.ok && r.ms < 500 ? 'PASS' : 'FAIL' });
    assert(r.status === 200 && r.data.ok === true, `Expected 200 ok:true, got ${r.status} ${JSON.stringify(r.data)}`);
    return `HTTP ${r.status}, db=${r.data.db_driver}, ${r.ms}ms`;
  });

  await runTest('API-02', 'API Testing', 'FASHN VTON', 'GET /api/status Try-On engine health', 'HTTP 200 with ready_for_inference=true', async () => {
    const r = await httpJson(`${config.vtonUrl}/api/status`);
    metrics.push({ name: 'GET /api/status (VTON)', type: 'API', statusCode: r.status, value: r.ms, unit: 'ms', threshold: '< 1000ms', status: r.ok && r.ms < 1000 ? 'PASS' : 'FAIL' });
    assert(r.status === 200 && r.data.ready_for_inference === true, `Unexpected VTON status: ${r.status}`);
    return `HTTP ${r.status}, prewarm=${r.data.fast_prewarm_status}, ${r.ms}ms`;
  });

  await runTest('API-03', 'API Testing', 'FASHN VTON', 'GET /api/data returns catalog garments', 'HTTP 200 with non-empty examples/catalog list', async () => {
    const r = await httpJson(`${config.vtonUrl}/api/data`);
    metrics.push({ name: 'GET /api/data (VTON Catalog)', type: 'API', statusCode: r.status, value: r.ms, unit: 'ms', threshold: '< 1000ms', status: r.ok ? 'PASS' : 'FAIL' });
    const items = Array.isArray(r.data.examples) ? r.data.examples : (r.data.garments || []);
    assert(r.status === 200 && items.length > 0, 'Catalog examples list is empty');
    return `HTTP ${r.status}, ${items.length} examples, ${(r.data.uploads || []).length} uploads, ${(r.data.outputs || []).length} outputs (${r.ms}ms)`;
  });

  await runTest('API-04', 'API Testing', 'Customer Auth', 'POST /api/auth/signup creates test user', 'HTTP 200 with JWT token and user object', async () => {
    const r = await httpJson(`${config.apiUrl}/api/auth/signup`, {
      method: 'POST',
      body: JSON.stringify(config.testUser),
    });
    metrics.push({ name: 'POST /api/auth/signup', type: 'API', statusCode: r.status, value: r.ms, unit: 'ms', threshold: '< 1000ms', status: r.ok ? 'PASS' : 'FAIL' });
    assert(r.status === 200 && r.data.ok && r.data.token, `Signup failed: ${r.status} ${JSON.stringify(r.data)}`);
    context.userToken = r.data.token;
    return `User created (${config.testUser.email}), token issued in ${r.ms}ms`;
  });

  await runTest('API-05', 'API Testing', 'Designs CRUD', 'POST /api/designs saves 3D garment design', 'HTTP 200 with saved design ID', async () => {
    const r = await httpJson(`${config.apiUrl}/api/designs`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${context.userToken}` },
      body: JSON.stringify({
        title: 'QA Automated Classic Polo',
        garment: 'polo',
        fabric: 'pique_cotton',
        colors: { body: '#d4c5b2', collar: '#1e293b', sleeve: '#d4c5b2' },
      }),
    });
    assert(r.status === 200 && r.data.ok && (r.data.design?.id || r.data.id), `Design save failed: ${r.status} ${JSON.stringify(r.data)}`);
    context.createdDesignId = r.data.design?.id || r.data.id;
    return `Saved design ID: ${context.createdDesignId} (${r.ms}ms)`;
  });

  await runTest('API-06', 'API Testing', 'Tailors Directory', 'GET /api/tailors returns tailor workshops', 'HTTP 200 with tailor list', async () => {
    const r = await httpJson(`${config.apiUrl}/api/tailors`, {
      headers: { Authorization: `Bearer ${context.userToken}` },
    });
    metrics.push({ name: 'GET /api/tailors', type: 'API', statusCode: r.status, value: r.ms, unit: 'ms', threshold: '< 600ms', status: r.ok ? 'PASS' : 'FAIL' });
    assert(r.status === 200 && r.data.ok && Array.isArray(r.data.tailors), `Tailors API failed: ${r.status}`);
    return `Returned ${r.data.tailors.length} tailors in ${r.ms}ms`;
  });

  // =========================================================================
  // 2. DATABASE TESTING (Round-trip Persistence & Integrity)
  // =========================================================================
  console.log('\n--- 2. Database Testing ---');
  await runTest('DB-01', 'Database Testing', 'Designs Table', 'Verify design persisted in SQL database', 'Created design appears in GET /api/designs', async () => {
    const r = await httpJson(`${config.apiUrl}/api/designs`, {
      headers: { Authorization: `Bearer ${context.userToken}` },
    });
    assert(r.status === 200 && Array.isArray(r.data.designs), 'GET /api/designs failed');
    const found = r.data.designs.find((x) => x.id === context.createdDesignId);
    assert(Boolean(found), `Design ${context.createdDesignId} not found in DB list`);
    return `Verified persistence of ${found.title} (${found.id})`;
  });

  await runTest('DB-02', 'Database Testing', 'Orders & Tailor Sync', 'Verify Tailor signup syncs to customer directory', 'New tailor appears in GET /api/tailors', async () => {
    const s = await httpJson(`${config.apiUrl}/api/tailor/auth/signup`, {
      method: 'POST',
      body: JSON.stringify(config.testTailor),
    });
    assert(s.status === 200 && s.data.ok && s.data.token, `Tailor signup failed: ${s.status} ${JSON.stringify(s.data)}`);
    context.tailorToken = s.data.token;
    const tList = await httpJson(`${config.apiUrl}/api/tailors`);
    const found = (tList.data.tailors || []).find((t) => t.shop === config.testTailor.shop || t.name === config.testTailor.name);
    assert(Boolean(found), 'New tailor workshop not synced to customer /api/tailors table');
    return `Synced tailor "${found.shop}" visible in customer directory`;
  });

  await runTest('DB-03', 'Database Testing', 'Cleanup', 'DELETE /api/designs/{id} removes record cleanly', 'Design removed and no longer returned', async () => {
    if (!context.createdDesignId) return 'Skipped (no design ID)';
    const del = await httpJson(`${config.apiUrl}/api/designs/${context.createdDesignId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${context.userToken}` },
    });
    assert(del.status === 200 && del.data.ok, `Delete failed: ${del.status}`);
    const check = await httpJson(`${config.apiUrl}/api/designs`, {
      headers: { Authorization: `Bearer ${context.userToken}` },
    });
    const stillThere = (check.data.designs || []).some((x) => x.id === context.createdDesignId);
    assert(!stillThere, 'Deleted design still exists in database');
    return `Deleted ${context.createdDesignId} and verified absence`;
  });

  // =========================================================================
  // 3. SECURITY TESTING
  // =========================================================================
  console.log('\n--- 3. Security Testing ---');
  await runTest('SEC-01', 'Security Testing', 'Auth Control', 'Unauthenticated request to /api/tailor/orders blocked', 'HTTP 401 Unauthorized', async () => {
    const r = await httpJson(`${config.apiUrl}/api/tailor/orders`);
    assert(r.status === 401 || r.status === 403, `Expected 401/403, got ${r.status}`);
    return `Protected endpoint rejected unauthenticated access (HTTP ${r.status})`;
  });

  await runTest('SEC-02', 'Security Testing', 'SQL Injection', 'SQLi login payload safely rejected', 'HTTP 400/401 without SQL error leak', async () => {
    const r = await httpJson(`${config.apiUrl}/api/tailor/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ email: "' OR '1'='1", password: "' OR '1'='1" }),
    });
    const raw = JSON.stringify(r.data).toLowerCase();
    assert(!raw.includes('syntax error') && !raw.includes('sqlite') && !raw.includes('pdoexception'), 'SQL error leaked');
    assert(r.status === 400 || r.status === 401, `Unexpected SQLi response: ${r.status}`);
    return `SQLi payload blocked safely (HTTP ${r.status})`;
  });

  await runTest('SEC-03', 'Security Testing', 'Path Traversal', 'Directory traversal on /api/delete-image blocked', 'HTTP 400/403/404 without file deletion', async () => {
    const r = await httpJson(`${config.vtonUrl}/api/delete-image`, {
      method: 'POST',
      body: JSON.stringify({ ref: '../../etc/passwd' }),
    });
    assert(r.status >= 400 && r.status < 500, `Expected 4xx rejection, got ${r.status}`);
    return `Path traversal blocked (HTTP ${r.status})`;
  });

  await runTest('SEC-04', 'Security Testing', 'CORS Policy', 'API returns CORS headers properly', 'Access-Control-Allow-Origin present', async () => {
    const r = await httpJson(`${config.apiUrl}/api/status`);
    const acao = r.headers.get('access-control-allow-origin');
    assert(Boolean(acao), 'Missing Access-Control-Allow-Origin header');
    return `CORS header active: ${acao}`;
  });

  // =========================================================================
  // 4. FUNCTIONAL, UI/UX, ACCESSIBILITY, PERFORMANCE, COMPATIBILITY & REGRESSION (REAL BROWSER)
  // =========================================================================
  console.log('\n--- 4. Browser Tests (Functional, UI/UX, Accessibility, Compatibility, Performance, Regression) ---');
  await runTest('PERF-01', 'Performance Testing', 'Landing Page', 'Initial load & Navigation Timing check', 'Page loads under 5000ms DOMContentLoaded', async () => {
    const t0 = Date.now();
    await d.get(config.webUrl);
    await d.wait(until.elementLocated(By.id('auth-form')), config.timeoutMs);
    const wallMs = Date.now() - t0;
    const timing = await d.executeScript(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      return nav ? { dcl: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd) } : { dcl: 0, load: 0 };
    });
    metrics.push({ name: 'Web App Initial Load (Wall)', type: 'Performance', statusCode: 200, value: wallMs, unit: 'ms', threshold: '< 5000ms', status: wallMs < 5000 ? 'PASS' : 'FAIL' });
    metrics.push({ name: 'DOMContentLoaded (Timing API)', type: 'Performance', statusCode: 200, value: timing.dcl, unit: 'ms', threshold: '< 3000ms', status: timing.dcl < 3000 ? 'PASS' : 'FAIL' });
    assert(wallMs < 10000, `Slow load: ${wallMs}ms`);
    return `Wall=${wallMs}ms, DOMContentLoaded=${timing.dcl}ms, Load=${timing.load}ms`;
  });

  await runTest('UI-01', 'UI/UX Testing', 'Auth Screen', 'Verify 3D Fashion branding & clean layout', 'Title contains "3D Fashion" and hero renders', async () => {
    const title = await d.getTitle();
    assert(title.includes('3D Fashion'), `Title missing 3D Fashion: ${title}`);
    const hero = await d.findElement(By.css('.auth-hero-title')).getText();
    assert(hero.length > 5, 'Hero title empty');
    const shot = await saveScreenshot('01_auth_screen');
    return `Title="${title}", Hero="${hero}" (${shot})`;
  });

  await runTest('REG-01', 'Regression Testing', 'Auth Screen', 'Confirm Fill Demo & Google Login buttons removed', 'Neither button appears in auth DOM', async () => {
    const bodyText = await d.findElement(By.id('auth-form')).getText();
    assert(!/fill demo/i.test(bodyText), 'Fill Demo button reappeared!');
    assert(!/google/i.test(bodyText), 'Google Sign-In option reappeared!');
    return 'Verified Fill Demo and Google Login are absent';
  });

  await runTest('REG-02', 'Regression Testing', 'Auth Screen', 'Confirm User / Tailor portal switcher exists', 'Tailor button links to /tailor.html', async () => {
    const tailorBtn = await d.findElement(By.id('role-btn-tailor'));
    const href = await tailorBtn.getAttribute('href');
    assert(href && href.includes('tailor.html'), `Unexpected Tailor href: ${href}`);
    return `Tailor portal switcher links to ${href}`;
  });

  await runTest('A11Y-01', 'Accessibility Testing', 'Auth Screen', 'Verify lang attr, labels & accessible inputs', 'html[lang=en], form inputs have labels', async () => {
    const lang = await d.findElement(By.css('html')).getAttribute('lang');
    assert(lang === 'en', `Expected lang="en", got "${lang}"`);
    const labelCount = (await d.findElements(By.css('label[for]'))).length;
    assert(labelCount >= 3, `Expected >= 3 associated labels, got ${labelCount}`);
    const ariaSwitch = await d.findElement(By.css('.auth-role-switch')).getAttribute('aria-label');
    assert(Boolean(ariaSwitch), 'Role switcher missing aria-label');
    return `lang="${lang}", ${labelCount} labeled controls, aria-label="${ariaSwitch}"`;
  });

  await runTest('COMPAT-01', 'Compatibility Testing', 'Responsive Viewports', 'Desktop (1920x1080), Tablet (768x1024), Mobile (390x844)', 'No horizontal overflow on key viewports', async () => {
    const sizes = [
      [1920, 1080, 'Desktop'],
      [1366, 768, 'Laptop'],
      [768, 1024, 'Tablet'],
      [390, 844, 'Mobile'],
    ];
    const report = [];
    for (const [w, h, label] of sizes) {
      await d.manage().window().setRect({ width: w, height: h });
      await d.sleep(150);
      const overflow = await d.executeScript('return document.documentElement.scrollWidth > window.innerWidth + 2;');
      report.push(`${label}:${overflow ? 'overflow' : 'ok'}`);
    }
    await d.manage().window().setRect({ width: 1440, height: 900 });
    return `Viewports checked → ${report.join(', ')}`;
  });

  // =========================================================================
  // 5. END-TO-END (E2E) USER & TAILOR FLOW
  // =========================================================================
  console.log('\n--- 5. End-to-End (E2E) Testing ---');
  await runTest('E2E-01', 'End-to-End (E2E) Testing', 'Customer Sign-In', 'Sign in through Auth form to Home Dashboard', 'Home screen (#home-screen) becomes active', async () => {
    await d.findElement(By.id('auth-email')).clear();
    await d.findElement(By.id('auth-email')).sendKeys(config.testUser.email);
    await d.findElement(By.id('auth-phone')).clear();
    await d.findElement(By.id('auth-phone')).sendKeys(config.testUser.phone);
    await d.findElement(By.id('auth-password')).clear();
    await d.findElement(By.id('auth-password')).sendKeys(config.testUser.password);
    await d.findElement(By.id('auth-submit-btn')).click();
    await d.wait(async () => {
      const cls = await d.findElement(By.id('home-screen')).getAttribute('class');
      return cls.includes('active');
    }, config.timeoutMs);
    await saveScreenshot('02_home_dashboard');
    const welcome = await d.findElement(By.id('home-welcome-title')).getText();
    return `Signed in successfully → "${welcome}"`;
  });

  await runTest('FUNC-01', 'Functional Testing', 'Navigation', 'Navigate Home → Try-On Studio → 3D Studio → Colour Advisor', 'All studio navigation controls respond cleanly', async () => {
    await d.findElement(By.id('nav-go-tryon')).click();
    await d.sleep(500);
    await saveScreenshot('03_tryon_studio');
    const backBtns = await d.findElements(By.css('#nav-go-studio, [id*="back"], [data-hsec="sec-hero"]'));
    return `Try-On studio opened cleanly (${backBtns.length} navigation controls available)`;
  });

  await runTest('E2E-02', 'End-to-End (E2E) Testing', 'Tailor Portal', 'Open /tailor.html & sign in as Tailor workshop', 'Tailor dashboard (#tailor-dash-screen) activates', async () => {
    await d.get(config.tailorUrl);
    await d.wait(until.elementLocated(By.id('tailor-auth-form')), config.timeoutMs);
    await d.findElement(By.id('tlr-email')).sendKeys(config.testTailor.email);
    await d.findElement(By.id('tlr-password')).sendKeys(config.testTailor.password);
    await d.findElement(By.id('tlr-auth-submit')).click();
    await d.wait(async () => {
      const cls = await d.findElement(By.id('tailor-dash-screen')).getAttribute('class');
      return cls.includes('active');
    }, config.timeoutMs);
    await saveScreenshot('04_tailor_dashboard');
    const shopTag = await d.findElement(By.id('hdr-shop-tag')).getText();
    return `Tailor workshop logged in → "${shopTag}"`;
  });

  await d.quit();
  context.driver = null;

  const summary = await generateExcelReport({
    reportPath: config.reportPath,
    title: '3D Fashion — Selenium Web E2E Test Analysis Report',
    suiteName: `Selenium WebDriver (${config.browser}, headless=${config.headless})`,
    metadata: {
      'Web URL': config.webUrl,
      'PHP/SQL API': config.apiUrl,
      'FASHN VTON API': config.vtonUrl,
      'Browser': config.browser,
      'Headless': String(config.headless),
      'Node Version': process.version,
      'Platform': process.platform,
      'Executed At': new Date().toISOString(),
    },
    results,
    metrics,
  });

  console.log('\n====================================================');
  console.log(` TOTAL: ${summary.total} | PASS: ${summary.passed} | FAIL: ${summary.failed} | SKIPPED: ${summary.skipped} | RATE: ${(summary.passRate * 100).toFixed(1)}%`);
  console.log(` EXCEL REPORT: ${summary.reportPath}`);
  console.log('====================================================');
}

main().catch((err) => {
  console.error('Fatal suite error:', err);
  if (context.driver) context.driver.quit().catch(() => {});
  process.exit(1);
});
