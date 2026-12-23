const path = require('path');

module.exports = {
  webUrl: process.env.WEB_URL || 'http://127.0.0.1:8000',
  tailorUrl: process.env.TAILOR_URL || 'http://127.0.0.1:8000/tailor.html',
  apiUrl: process.env.API_URL || 'http://127.0.0.1:8765',
  vtonUrl: process.env.VTON_URL || 'http://127.0.0.1:8766',
  browser: process.env.BROWSER || 'chrome',
  headless: process.env.HEADLESS !== 'false',
  timeoutMs: Number(process.env.TIMEOUT_MS || 15000),
  reportPath: path.join(__dirname, 'reports', '3D_Fashion_Selenium_Web_Report.xlsx'),
  screenshotsDir: path.join(__dirname, 'reports', 'screenshots'),
  testUser: {
    name: 'QA Selenium Tester',
    email: `qa.selenium.${Date.now()}@studio3d.test`,
    phone: '9876543210',
    password: 'QaPassword@123',
  },
  testTailor: {
    name: 'QA Master Tailor',
    shop: 'QA Automated Atelier',
    city: 'Hyderabad',
    phone: '9123456789',
    category: 'Shirts',
    email: `qa.tailor.${Date.now()}@studio3d.test`,
    password: 'QaTailor@123',
  },
};
