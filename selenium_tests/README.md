# 3D Fashion — Selenium Web Test Suite (Node.js)

End-to-end automated testing suite built with **Node.js + `selenium-webdriver` + `exceljs`** covering the complete **3D Fashion** web application (`http://localhost:8000`), Tailor Portal (`/tailor.html`), PHP + SQL backend (`http://localhost:8765`), and FASHN VTON Try-On backend (`http://localhost:8766`).

## Testing Categories Covered
1. Functional Testing
2. UI/UX Testing
3. Compatibility Testing (Desktop / Laptop / Tablet / Mobile viewports)
4. Performance Testing (Navigation Timing & API latencies)
5. Security Testing (SQLi, XSS, Auth bypass, Path traversal, CORS)
6. API Testing (Auth, Designs CRUD, Tailors, Orders, Tailor Portal, VTON)
7. Database Testing (SQLite schema integrity & round-trip persistence)
8. Accessibility Testing (Labels, lang, title, focusable controls, ARIA)
9. Regression Testing (No demo fill button, no Google login, User/Tailor switch, INR ₹ pricing)
10. End-to-End (E2E) Testing (User signup → Colour Advisor → 3D Studio → Try-On → Tailor Portal)

## Setup & Run
```bash
cd selenium_tests
npm install
npm test
```

Headless mode (default):
```bash
npm run test:headless
```

Run with visible browser:
```powershell
$env:HEADLESS="false"; npm test
```

## Excel Analysis Output
Automatically generates:
`reports/3D_Fashion_Selenium_Web_Report.xlsx`

Sheets included:
- **Executive Summary** (KPIs, Pass Rate %, Environment metadata)
- **Category Analysis** (Pass/Fail/Skip breakdown per category)
- **Detailed Test Results** (All tests, steps/actual/expected, timings, screenshots)
- **Performance & API Metrics**
- **Defect Log**
