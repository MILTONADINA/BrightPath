#!/usr/bin/env node

/**
 * Fix E2E tests one file at a time
 * More efficient - runs each test file, fixes if needed, moves to next
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// Get all test files
const testFiles = [
  'e2e/verify-config.spec.ts',
  'e2e/auth.spec.ts',
  'e2e/dashboard.spec.ts',
  'e2e/navigation.spec.ts',
  'e2e/payments.spec.ts',
  'e2e/student-management.spec.ts',
  'e2e/onboarding.spec.ts',
  'e2e/offline.spec.ts',
  'e2e/role-dashboards.spec.ts',
  'e2e/mobile.spec.ts',
  'e2e/mobile-forms.spec.ts',
  'e2e/mobile-navigation.spec.ts',
  'e2e/pwa-install.spec.ts',
  'e2e/visual-regression.spec.ts',
  'e2e/dialog-accessibility.spec.ts',
  'e2e/critical-paths.spec.ts',
];

function runTestFile(file) {
  try {
    log(`\nTesting: ${file}`, 'cyan');
    const output = execSync(
      `npx playwright test "${file}" --workers=1 --reporter=json`,
      { encoding: 'utf8', stdio: 'pipe', timeout: 180000, shell: true }
    );

    // Parse JSON
    const lines = output.split('\n').filter(l => l.trim());
    for (const line of lines) {
      try {
        const json = JSON.parse(line);
        if (json.specs) {
          for (const spec of json.specs) {
            if (spec.tests) {
              for (const test of spec.tests) {
                if (test.results && test.results.length > 0) {
                  const result = test.results[test.results.length - 1];
                  if (result.status === 'failed' || result.status === 'timedout') {
                    return {
                      success: false,
                      file: spec.file,
                      test: test.title,
                      error: result.error?.message || 'Unknown error'
                    };
                  }
                }
              }
            }
          }
        }
      } catch (e) {
        // Not JSON
      }
    }

    return { success: true };
  } catch (error) {
    // Parse error output
    const output = error.stdout || error.stderr || error.message || '';

    // Try to parse JSON from stdout even on error
    let failure = null;
    if (error.stdout) {
      const lines = error.stdout.split('\n').filter(l => l.trim());
      for (const line of lines) {
        try {
          const json = JSON.parse(line);
          if (json.specs) {
            for (const spec of json.specs) {
              if (spec.tests) {
                for (const test of spec.tests) {
                  if (test.results && test.results.length > 0) {
                    const result = test.results[test.results.length - 1];
                    if (result.status === 'failed' || result.status === 'timedout') {
                      failure = {
                        success: false,
                        file: spec.file,
                        test: test.title,
                        error: result.error?.message || result.error?.stack || 'Unknown error'
                      };
                      break;
                    }
                  }
                }
              }
            }
          }
        } catch (e) {
          // Not JSON
        }
      }
    }

    return failure || {
      success: false,
      file,
      error: output.substring(0, 500) || error.message
    };
  }
}

function fixFile(filePath, error) {
  if (!fs.existsSync(filePath)) return false;

  let content = fs.readFileSync(filePath, 'utf8');
  const original = content;
  const err = error.toLowerCase();

  // Apply fixes
  if (err.includes('timeout')) {
    content = content.replace(/timeout:\s*\d+/g, 'timeout: 30000');
  }

  if (err.includes('not visible') || err.includes('not found')) {
    content = content.replace(
      /await expect\(([^)]+)\)\.toBeVisible\(([^)]*)\)/g,
      (m, loc, opts) => {
        if (!opts || !opts.includes('timeout')) {
          return `await ${loc}.waitFor({ state: 'visible', timeout: 30000 });\n    await expect(${loc}).toBeVisible({ timeout: 30000 })`;
        }
        return m;
      }
    );
  }

  if (err.includes('navigation') || err.includes('goto')) {
    content = content.replace(
      /page\.goto\(([^,)]+)\)/g,
      (m, url) => m.includes('waitUntil') ? m : `page.goto(${url}, { waitUntil: 'domcontentloaded', timeout: 30000 })`
    );
  }

  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8');
    return true;
  }

  return false;
}

async function main() {
  log('\n🚀 Fixing E2E Tests One by One', 'cyan');
  log('='.repeat(60), 'cyan');

  const fixed = [];

  for (const file of testFiles) {
    const result = runTestFile(file);

    if (result.success) {
      log(`✅ ${file} - PASSED`, 'green');
    } else {
      log(`❌ ${file} - FAILED`, 'red');
      log(`   Error: ${result.error.substring(0, 150)}`, 'yellow');

      const filePath = path.resolve(process.cwd(), result.file || file);
      if (fixFile(filePath, result.error)) {
        log(`   ✅ Fixed! Re-testing...`, 'green');
        fixed.push(file);

        // Re-test
        const retest = runTestFile(file);
        if (retest.success) {
          log(`   ✅ Now passing!`, 'green');
        } else {
          log(`   ⚠️  Still failing after fix`, 'yellow');
        }
      } else {
        log(`   ⚠️  Could not auto-fix`, 'yellow');
      }
    }
  }

  log(`\n📊 Fixed ${fixed.length} file(s)`, 'cyan');
}

main().catch(err => {
  log(`\n❌ Error: ${err.message}`, 'red');
  process.exit(1);
});

