const path = require('path');

module.exports = {
  appiumHost: process.env.APPIUM_HOST || '127.0.0.1',
  appiumPort: Number(process.env.APPIUM_PORT || 4723),
  appiumPath: process.env.APPIUM_PATH || '/',
  apiUrl: process.env.API_URL || 'http://127.0.0.1:8765',
  vtonUrl: process.env.VTON_URL || 'http://127.0.0.1:8766',
  reportPath: path.join(__dirname, 'reports', '3D_Fashion_Appium_Android_Report.xlsx'),
  screenshotsDir: path.join(__dirname, 'reports', 'screenshots'),
  capabilities: {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:deviceName': process.env.ANDROID_DEVICE || 'Android Emulator',
    'appium:appPackage': process.env.APP_PACKAGE || 'com.atelier.fashion3d',
    'appium:appActivity': process.env.APP_ACTIVITY || '.MainActivity',
    'appium:app': process.env.ANDROID_APK_PATH || undefined,
    'appium:noReset': false,
    'appium:newCommandTimeout': 120,
    'appium:autoGrantPermissions': true,
  },
  testUser: {
    name: 'QA Android Tester',
    email: `qa.android.${Date.now()}@studio3d.test`,
    validPhone: '9876543210',
    invalidPhonePrefix: '5123456789',
    shortPhone: '98765',
    password: 'QaAndroid@123',
  },
};
