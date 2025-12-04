#!/usr/bin/env node

/**
 * Comprehensive Test Verification Script
 * Runs all test suites multiple times to verify stability
 */

const { execSync } = require('child_process');
const fs = require('fs');

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function runCommand(command, description) {
  try {
    const output = execSync(command, {
      encoding: 'utf8',
      stdio: 'pipe',
      cwd: process.cwd()
    });
    return { success: true, output };
  } catch (error) {
    return {
      success: false,
      output: error.stdout || error.message,
      error: error.stderr || error.message
    };
  }
}

function extractTestStats(output) {
  const lines = output.split('\n');
  const stats = {
    passed: 0,
    failed: 0,
    total: 0,
    files: 0
  };

  for (const line of lines) {
    // Match patterns like "Test Files  78 passed"
    const fileMatch = line.match(/Test Files\s+(\d+)\s+(passed|failed)/);
    if (fileMatch) {
      stats.files = parseInt(fileMatch[1]);
    }

    // Match patterns like "Tests  165 passed"
    const testMatch = line.match(/Tests\s+(\d+)\s+(passed|failed)/);
    if (testMatch) {
      stats.total = parseInt(testMatch[1]);
      if (testMatch[2] === 'passed') {
        stats.passed = stats.total;
      } else {
        stats.failed = stats.total;
      }
    }

    // Match patterns like "✓ 165 passed"
    const checkMatch = line.match(/[✓✖]\s+(\d+)\s+(passed|failed)/);
    if (checkMatch) {
      const count = parseInt(checkMatch[1]);
      if (checkMatch[2] === 'passed') {
        stats.passed = count;
      } else {
        stats.failed = count;
      }
      if (!stats.total) stats.total = count;
    }
  }

  return stats;
}

function runMultipleTests(command, description, runs = 5) {
  log(`\n${'='.repeat(60)}`, 'cyan');
  log(`Running ${description} ${runs} times...`, 'cyan');
  log('='.repeat(60), 'cyan');

  const results = [];
  let allPassed = true;

  for (let i = 1; i <= runs; i++) {
    log(`\n[Run ${i}/${runs}] ${description}`, 'blue');
    const result = runCommand(command, description);

    if (result.success) {
      const stats = extractTestStats(result.output);
      results.push({ run: i, success: true, stats });

      if (stats.failed > 0) {
        allPassed = false;
        log(`  ❌ Run ${i} FAILED: ${stats.failed} tests failed`, 'red');
      } else {
        log(`  ✅ Run ${i} PASSED: ${stats.passed || stats.total} tests`, 'green');
      }
    } else {
      allPassed = false;
      results.push({ run: i, success: false, error: result.error });
      log(`  ❌ Run ${i} FAILED with error`, 'red');
      if (result.error) {
        log(`  Error: ${result.error.substring(0, 200)}...`, 'yellow');
      }
    }
  }

  // Summary
  log(`\n${'='.repeat(60)}`, 'cyan');
  log(`${description} Summary:`, 'cyan');
  log('='.repeat(60), 'cyan');

  const passedRuns = results.filter(r => r.success && (!r.stats || r.stats.failed === 0)).length;
  const failedRuns = runs - passedRuns;

  if (allPassed && passedRuns === runs) {
    log(`✅ All ${runs} runs PASSED`, 'green');
  } else {
    log(`⚠️  ${passedRuns}/${runs} runs passed, ${failedRuns} failed`, 'yellow');
  }

  // Show consistency
  if (results.every(r => r.success && r.stats)) {
    const allStats = results.map(r => r.stats);
    const firstStats = allStats[0];
    const consistent = allStats.every(s =>
      s.passed === firstStats.passed &&
      s.failed === firstStats.failed &&
      s.total === firstStats.total
    );

    if (consistent) {
      log(`✅ Results are consistent across all runs`, 'green');
      log(`   Tests: ${firstStats.total}, Passed: ${firstStats.passed}, Failed: ${firstStats.failed}`, 'cyan');
    } else {
      log(`⚠️  Results vary between runs (potential flakiness)`, 'yellow');
      allStats.forEach((stats, idx) => {
        log(`   Run ${idx + 1}: ${stats.passed}/${stats.total} passed`, 'yellow');
      });
    }
  }

  return { allPassed, results };
}

// Main execution
log('\n🚀 Starting Comprehensive Test Verification', 'cyan');
log('='.repeat(60), 'cyan');

const startTime = Date.now();
const results = {
  unit: null,
  lint: null,
  a11y: null,
  e2e: null,
};

// 1. Unit Tests (5 runs)
results.unit = runMultipleTests(
  'npm run test:quick',
  'Unit Tests',
  5
);

// 2. Lint (5 runs)
results.lint = runMultipleTests(
  'npm run lint',
  'Lint',
  5
);

// 3. Accessibility Tests (5 runs)
results.a11y = runMultipleTests(
  'npm run test:a11y',
  'Accessibility Tests',
  5
);

// 4. E2E Tests (3 runs - takes longer)
log(`\n${'='.repeat(60)}`, 'cyan');
log('Note: E2E tests take longer, running 3 times...', 'yellow');
log('='.repeat(60), 'cyan');
results.e2e = runMultipleTests(
  'npm run test:e2e',
  'E2E Tests',
  3
);

// Final Summary
const endTime = Date.now();
const duration = ((endTime - startTime) / 1000).toFixed(2);

log(`\n${'='.repeat(60)}`, 'cyan');
log('📊 FINAL VERIFICATION SUMMARY', 'cyan');
log('='.repeat(60), 'cyan');

const allTests = [
  { name: 'Unit Tests', result: results.unit },
  { name: 'Lint', result: results.lint },
  { name: 'Accessibility Tests', result: results.a11y },
  { name: 'E2E Tests', result: results.e2e },
];

let allPassed = true;
allTests.forEach(({ name, result }) => {
  if (result && result.allPassed) {
    log(`✅ ${name}: PASSED`, 'green');
  } else if (result) {
    log(`❌ ${name}: FAILED`, 'red');
    allPassed = false;
  } else {
    log(`⚠️  ${name}: NOT RUN`, 'yellow');
  }
});

log(`\n⏱️  Total Duration: ${duration}s`, 'cyan');

if (allPassed) {
  log('\n🎉 ALL TEST SUITES PASSED ALL RUNS!', 'green');
  log('✅ Codebase is stable and ready for production', 'green');
  process.exit(0);
} else {
  log('\n⚠️  SOME TEST SUITES FAILED', 'yellow');
  log('Please review the failures above', 'yellow');
  process.exit(1);
}

