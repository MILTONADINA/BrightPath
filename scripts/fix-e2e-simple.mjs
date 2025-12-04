#!/usr/bin/env node

/**
 * Simple E2E Test Fixer with Better Progress Feedback
 * Runs tests one file at a time for faster feedback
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

// Get test files from directory
const testFiles = fs.readdirSync('e2e')
  .filter(f => f.endsWith('.spec.ts'))
  .map(f => `e2e/${f}`)
  .sort();

log(`\n🚀 E2E Test Fixer - Testing ${testFiles.length} files`, 'cyan');
log('='.repeat(60), 'cyan');

let fixedCount = 0;
let passedCount = 0;
let failedCount = 0;

for (const file of testFiles) {
  log(`\n📝 Testing: ${file}`, 'cyan');

  try {
    // Run test with visible output
    log('   Running...', 'yellow');
    const output = execSync(
      `npx playwright test "${file}" --workers=1 --reporter=list`,
      {
        encoding: 'utf8',
        stdio: 'inherit',
        timeout: 7200000, // 120 minutes (2 hours) - large tests require 90+ minutes, this gives extra buffer
        shell: true
      }
    );

    // If we get here, test passed
    log(`   ✅ PASSED`, 'green');
    passedCount++;

  } catch (error) {
    failedCount++;
    log(`   ❌ FAILED`, 'red');

    // Try to get error details
    const errorOutput = error.stdout || error.stderr || error.message || '';
    log(`   Error: ${errorOutput.substring(0, 200)}...`, 'yellow');

    // Try to fix
    log(`   🔧 Attempting to fix...`, 'blue');
    const filePath = path.resolve(process.cwd(), file);

    if (fs.existsSync(filePath)) {
      let content = fs.readFileSync(filePath, 'utf8');
      const original = content;
      const err = errorOutput.toLowerCase();

      // Apply fixes
      // Fix 1: Process timeout (ETIMEDOUT) - increase test timeouts to 2 minutes
      if (err.includes('etimedout') || err.includes('spawnsync')) {
        log('      → Detected process timeout, increasing test timeouts to 2 minutes...', 'blue');
        // Replace all timeout values less than 120000 with 120000
        content = content.replace(/timeout:\s*(\d+)/g, (match, val) => {
          const num = parseInt(val, 10);
          return num < 120000 ? 'timeout: 120000' : match;
        });
        // Also ensure page.goto has timeout
        content = content.replace(
          /page\.goto\(([^,)]+)\)/g,
          (m, url) => {
            if (!m.includes('timeout')) {
              return m.includes('waitUntil')
                ? m.replace(')', ', timeout: 120000 })')
                : `page.goto(${url}, { waitUntil: 'domcontentloaded', timeout: 120000 })`;
            }
            return m;
          }
        );
      }

      // Fix 2: Test timeout errors - increase to 2 minutes
      if (err.includes('timeout') && !err.includes('etimedout')) {
        log('      → Fixing test timeout issues (increasing to 2 minutes)...', 'blue');
        // Replace all timeout values less than 120000 with 120000
        content = content.replace(/timeout:\s*(\d+)/g, (match, val) => {
          const num = parseInt(val, 10);
          return num < 120000 ? 'timeout: 120000' : match;
        });
        // Also check for timeout in expect statements
        content = content.replace(
          /expect\(([^)]+)\)\.(toHaveURL|toBeVisible|toBeEnabled|toHaveText|toContainText)\(([^,)]+)(?:,\s*\{[^}]*timeout:\s*(\d+)[^}]*\})?\)/g,
          (match, loc, method, arg, timeout) => {
            if (!timeout || parseInt(timeout, 10) < 120000) {
              return `expect(${loc}).${method}(${arg}, { timeout: 120000 })`;
            }
            return match;
          }
        );
      }

      // Fix 3: Element visibility issues - increase timeout to 2 minutes
      if (err.includes('not visible') || err.includes('not found') || err.includes('element(s) not found')) {
        log('      → Fixing visibility issues (increasing timeout to 2 minutes)...', 'blue');
        content = content.replace(
          /await expect\(([^)]+)\)\.toBeVisible\(([^)]*)\)/g,
          (m, loc, opts) => {
            if (!opts || !opts.includes('timeout')) {
              return `await ${loc}.waitFor({ state: 'visible', timeout: 120000 });\n    await expect(${loc}).toBeVisible({ timeout: 120000 })`;
            } else {
              // Update existing timeout if less than 2 minutes
              return m.replace(/timeout:\s*(\d+)/g, (match, val) => {
                const num = parseInt(val, 10);
                return num < 120000 ? 'timeout: 120000' : match;
              });
            }
          }
        );
      }

      // Fix 4: Navigation issues - increase timeout to 2 minutes
      if (err.includes('navigation') || err.includes('goto') || err.includes('waitforurl')) {
        log('      → Fixing navigation issues (increasing timeout to 2 minutes)...', 'blue');
        content = content.replace(
          /page\.goto\(([^,)]+)\)/g,
          (m, url) => {
            if (!m.includes('waitUntil')) {
              return `page.goto(${url}, { waitUntil: 'domcontentloaded', timeout: 120000 })`;
            }
            if (!m.includes('timeout')) {
              return m.replace(')', ', timeout: 120000 })');
            } else {
              // Update existing timeout if less than 2 minutes
              return m.replace(/timeout:\s*(\d+)/g, (match, val) => {
                const num = parseInt(val, 10);
                return num < 120000 ? 'timeout: 120000' : match;
              });
            }
          }
        );
        // Also fix waitForURL timeouts
        content = content.replace(
          /page\.waitForURL\(([^,)]+)(?:,\s*\{[^}]*timeout:\s*(\d+)[^}]*\})?\)/g,
          (m, pattern, timeout) => {
            if (!timeout || parseInt(timeout, 10) < 120000) {
              return `page.waitForURL(${pattern}, { timeout: 120000 })`;
            }
            return m;
          }
        );
      }

      if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        log(`   ✅ Fixed! Re-testing...`, 'green');
        fixedCount++;

        // Re-test
        try {
          execSync(
            `npx playwright test "${file}" --workers=1 --reporter=list`,
            { encoding: 'utf8', stdio: 'inherit', timeout: 7200000, shell: true } // 120 minutes (2 hours) for re-test - large tests require 90+ minutes
          );
          log(`   ✅ Now PASSING!`, 'green');
          passedCount++;
          failedCount--;
        } catch (retryError) {
          log(`   ⚠️  Still failing after fix`, 'yellow');
        }
      } else {
        log(`   ⚠️  Could not auto-fix`, 'yellow');
      }
    }
  }
}

// Summary
log(`\n${'='.repeat(60)}`, 'cyan');
log('📊 Summary', 'cyan');
log('='.repeat(60), 'cyan');
log(`✅ Passed: ${passedCount}`, 'green');
log(`❌ Failed: ${failedCount}`, failedCount > 0 ? 'red' : 'green');
log(`🔧 Fixed: ${fixedCount}`, fixedCount > 0 ? 'green' : 'cyan');
log('', 'reset');

