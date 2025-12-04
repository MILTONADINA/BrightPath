/**
 * Test Runner Script
 * Runs all test suites in batches and captures results
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const testSuites = [
  { name: 'Smoke Tests', path: 'src/tests/smoke' },
  { name: 'System Tests', path: 'src/tests/system' },
  { name: 'Regression Tests', path: 'src/tests/regression' },
  { name: 'Performance Tests', path: 'src/tests/performance/load-stress.test.ts' },
  { name: 'Security Penetration Tests', path: 'src/tests/security/penetration.test.ts' },
  { name: 'Usability Tests', path: 'src/tests/usability' },
  { name: 'Compatibility Tests', path: 'src/tests/compatibility' },
  { name: 'Acceptance Tests', path: 'src/tests/acceptance' },
  { name: 'Unit Tests - Lib', path: 'src/tests/lib' },
  { name: 'Unit Tests - Hooks', path: 'src/tests/hooks' },
  { name: 'Unit Tests - Components', path: 'src/tests/components' },
  { name: 'Integration Tests', path: 'src/tests/integration' },
  { name: 'Security Tests', path: 'src/tests/security' },
  { name: 'Mutation Tests', path: 'src/tests/mutations' },
];

const results = [];
const errors = [];

console.log('Starting comprehensive test execution...\n');

testSuites.forEach((suite, index) => {
  console.log(`[${index + 1}/${testSuites.length}] Running ${suite.name}...`);

  try {
    const output = execSync(
      `npm run test -- ${suite.path} --run --reporter=json --no-coverage`,
      {
        encoding: 'utf-8',
        stdio: 'pipe',
        timeout: 120000 // 2 minutes per suite
      }
    );

    const result = JSON.parse(output);
    results.push({
      suite: suite.name,
      status: 'passed',
      testFiles: result.numTotalTestSuites || 0,
      tests: result.numTotalTests || 0,
      passed: result.numPassedTests || 0,
      failed: result.numFailedTests || 0,
      duration: result.startTime ? (Date.now() - result.startTime) : 0,
    });

    console.log(`  ✓ ${suite.name}: ${result.numPassedTests || 0}/${result.numTotalTests || 0} tests passed\n`);
  } catch (error) {
    const errorOutput = error.stdout || error.message;
    errors.push({
      suite: suite.name,
      error: errorOutput.substring(0, 500), // First 500 chars
    });

    results.push({
      suite: suite.name,
      status: 'failed',
      error: errorOutput.substring(0, 500),
    });

    console.log(`  ✗ ${suite.name}: FAILED\n`);
  }
});

// Generate report
const report = {
  timestamp: new Date().toISOString(),
  summary: {
    total: testSuites.length,
    passed: results.filter(r => r.status === 'passed').length,
    failed: results.filter(r => r.status === 'failed').length,
  },
  results,
  errors,
};

const reportPath = path.join(__dirname, '../test-results.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

console.log('\n=== Test Execution Summary ===');
console.log(`Total Suites: ${report.summary.total}`);
console.log(`Passed: ${report.summary.passed}`);
console.log(`Failed: ${report.summary.failed}`);
console.log(`\nFull report saved to: ${reportPath}`);

process.exit(report.summary.failed > 0 ? 1 : 0);

