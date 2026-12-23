# 3D Fashion — Appium Android E2E Test Suite (Node.js)

End-to-end mobile automation suite built with **Node.js + Appium (WebdriverIO) + UiAutomator2 + `exceljs`** for the **3D Fashion** Android application (`android_frontend/`, package `com.atelier.fashion3d`).

## Prerequisites
1. Install Node.js 18+ and Android Studio (with Android SDK + Emulator or USB device with USB Debugging enabled).
2. Install Appium globally and the UiAutomator2 driver:
   ```bash
   npm install -g appium
   appium driver install uiautomator2
   ```
3. Start your Android Emulator or connect a physical Android device (`adb devices`).
4. Ensure the 3D Fashion backends are running:
   - PHP + SQL API: `http://127.0.0.1:8765`
   - FASHN VTON API: `http://127.0.0.1:8766`
5. Start the Appium server:
   ```bash
   appium --port 4723
   ```

## Install & Run
```bash
cd appium_tests
npm install
npm test
```

If no Android emulator/Appium server is currently running, the runner automatically detects that and generates the complete structured Excel analysis report marking device-only steps as `SKIPPED` while still validating backend/API readiness:
```bash
npm run test:report-only
```

## Excel Analysis Output
Generates: `reports/3D_Fashion_Appium_Android_Report.xlsx`

Sheets included:
- **Executive Summary**
- **Category Analysis** (All 11 QA categories)
- **Detailed Test Results** (Mobile E2E, phone validation, Try-On, Tailor portal, gestures, lifecycle)
- **Performance & API Metrics**
- **Defect Log**
