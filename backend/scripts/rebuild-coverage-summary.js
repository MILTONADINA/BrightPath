#!/usr/bin/env node
/**
 * Jest's `coverage-summary.json` reporter silently drops ~234 of 648
 * instrumented files (Gap-5 split files), making the summary report wrong
 * even though the underlying threshold gate is correct.
 *
 * This script regenerates `coverage-summary.json` from `coverage-final.json`
 * directly via istanbul-reports, which produces the full 648-file output.
 *
 * Run after `npm run test:cov`.
 */
const fs = require('fs');
const path = require('path');
const libCoverage = require('istanbul-lib-coverage');
const libReport = require('istanbul-lib-report');
const reports = require('istanbul-reports');

const coverageDir = path.resolve(__dirname, '..', 'coverage');
const finalPath = path.join(coverageDir, 'coverage-final.json');
const summaryPath = path.join(coverageDir, 'coverage-summary.json');

if (!fs.existsSync(finalPath)) {
  console.error('coverage-final.json missing — run `npm run test:cov` first.');
  process.exit(1);
}

const cf = JSON.parse(fs.readFileSync(finalPath, 'utf8'));
const map = libCoverage.createCoverageMap({});
for (const v of Object.values(cf)) map.addFileCoverage(v);

const ctx = libReport.createContext({
  coverageMap: map,
  dir: coverageDir,
});
const report = reports.create('json-summary', { file: 'coverage-summary.json' });
report.execute(ctx);

const rebuilt = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
const fileCount = Object.keys(rebuilt).filter((k) => k !== 'total').length;
console.log(`Rebuilt coverage-summary.json: ${fileCount} files.`);
const t = rebuilt.total;
console.log(
  `  lines:      ${t.lines.pct}% (${t.lines.covered}/${t.lines.total})\n` +
    `  statements: ${t.statements.pct}% (${t.statements.covered}/${t.statements.total})\n` +
    `  functions:  ${t.functions.pct}% (${t.functions.covered}/${t.functions.total})\n` +
    `  branches:   ${t.branches.pct}% (${t.branches.covered}/${t.branches.total})`,
);
