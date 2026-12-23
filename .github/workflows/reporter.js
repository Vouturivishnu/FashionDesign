const fs = require("fs");
const path = require("path");
const ExcelJS = require("exceljs");

const CATEGORIES = [
  "1. Functional Testing",
  "2. UI/UX Testing",
  "3. Compatibility Testing",
  "4. Performance Testing",
  "5. Security Testing",
  "6. API Testing",
  "7. Database Testing",
  "8. Accessibility Testing",
  "9. Mobile-Specific Testing",
  "10. Regression Testing",
  "11. End-to-End (E2E) Testing",
];

async function writeExcelReport({ suiteName, target, rows, outDir }) {
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filePath = path.join(outDir, `${suiteName}-report-${stamp}.xlsx`);

  const wb = new ExcelJS.Workbook();

  // Tab 1: Summary
  const summary = wb.addWorksheet("Summary");
  summary.columns = [
    { header: "Metric", key: "metric", width: 32 },
    { header: "Value", key: "value", width: 24 },
  ];
  summary.addRows([
    { metric: "Suite", value: suiteName },
    { metric: "Target", value: target },
    { metric: "Executed At (UTC)", value: new Date().toISOString() },
    { metric: "Total Cases", value: { formula: `COUNTA(Test_Results!A2:A${rows.length + 1})` } },
    { metric: "Passed", value: { formula: `COUNTIF(Test_Results!E2:E${rows.length + 1},"PASS")` } },
    { metric: "Failed", value: { formula: `COUNTIF(Test_Results!E2:E${rows.length + 1},"FAIL")` } },
    { metric: "Skipped", value: { formula: `COUNTIF(Test_Results!E2:E${rows.length + 1},"SKIP")` } },
  ]);

  // Tab 2: Detailed Results
  const sheet = wb.addWorksheet("Test_Results");
  sheet.columns = [
    { header: "Case ID", key: "id", width: 12 },
    { header: "Category", key: "category", width: 30 },
    { header: "Scenario / E2E Step", key: "scenario", width: 42 },
    { header: "Expected", key: "expected", width: 30 },
    { header: "Status", key: "status", width: 10 },
    { header: "Duration (ms)", key: "durationMs", width: 15 },
    { header: "Notes / Error", key: "notes", width: 45 },
  ];
  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E78" } };
  sheet.addRows(rows);

  // Tab 3: Category Analysis
  const catSheet = wb.addWorksheet("Category_Analysis");
  catSheet.columns = [
    { header: "Category", key: "category", width: 32 },
    { header: "Pass", key: "pass", width: 10 },
    { header: "Fail", key: "fail", width: 10 },
    { header: "Skip", key: "skip", width: 10 },
  ];
  CATEGORIES.forEach((cat, idx) => {
    const r = idx + 2;
    catSheet.addRow({
      category: cat,
      pass: { formula: `COUNTIFS(Test_Results!$B$2:$B$${rows.length + 1},A${r},Test_Results!$E$2:$E$${rows.length + 1},"PASS")` },
      fail: { formula: `COUNTIFS(Test_Results!$B$2:$B$${rows.length + 1},A${r},Test_Results!$E$2:$E$${rows.length + 1},"FAIL")` },
      skip: { formula: `COUNTIFS(Test_Results!$B$2:$B$${rows.length + 1},A${r},Test_Results!$E$2:$E$${rows.length + 1},"SKIP")` },
    });
  });

  await wb.xlsx.writeFile(filePath);
  return filePath;
}

module.exports = { writeExcelReport, CATEGORIES };
