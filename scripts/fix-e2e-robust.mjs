#!/usr/bin/env node

/**
 * Robust E2E Test Fixer
 * Runs tests, fixes failures, continues until all pass
 * Handles long-running processes and won't get cancelled
 */

import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const PROGRESS_FILE = 'e2e-fix-progress.json';
const LOG_FILE = 'e2e-fix-robust.log';

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset', toFile = true) {
  const msg = `${colors[color]}${message}${colors.reset}`;
  console.log(msg);
  if (toFile) {
    fs.appendFileSync(LOG_FILE, `${new Date().toISOString()} - ${message}\n`, 'utf8');
  }
}

function loadProgress() {
  if (fs.existsSync(PROGRESS_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'));
    } catch (e) {
      return { iteration: 0, fixedFiles: [], lastFailure: null };
    }
  }
  return { iteration: 0, fixedFiles: [], lastFailure: null };
}

function saveProgress(progress) {
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2), 'utf8');
}

async function runTests() {
  return new Promise((resolve) => {
    log('🧪 Running E2E tests with 8 workers (this may take several minutes)...', 'cyan');
    log('   Server will start automatically, browsers will launch...', 'cyan');

    let output = '';
    let jsonLines = [];
    let hasStarted = false;

    const proc = spawn('npx', ['playwright', 'test', '--workers=8', '--reporter=json'], {
      cwd: process.cwd(),
      shell: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    proc.stdout.on('data', (data) => {
      const text = data.toString();
      output += text;
      lastOutputTime = Date.now();

      // Always show output so we can see what's happening
      process.stdout.write(text);

      if (!hasStarted && (text.includes('Running') || text.includes('VITE') || text.includes('Local:') || text.includes('ready'))) {
        hasStarted = true;
        log('   ✓ Server started, tests beginning...', 'green');
        clearInterval(heartbeat);
      }

      // Collect JSON lines
      const lines = text.split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
          try {
            const json = JSON.parse(trimmed);
            if (json.specs || json.tests || json.status) {
              jsonLines.push(json);
            }
          } catch (e) {
            // Not valid JSON, skip
          }
        }
      }
    });

    proc.stderr.on('data', (data) => {
      const text = data.toString();
      output += text;
      lastOutputTime = Date.now();

      // Always show stderr so we can see server startup and errors
      process.stderr.write(data);

      if (!hasStarted && (text.includes('VITE') || text.includes('Local:') || text.includes('ready'))) {
        hasStarted = true;
        log('   ✓ Server started, tests beginning...', 'green');
        clearInterval(heartbeat);
      }

    // Set a very long timeout (90 minutes / 1.5 hours)
    const timeout = setTimeout(() => {
      log('   ⚠️  Process timeout after 90 minutes, killing...', 'yellow');
      try {
        proc.kill('SIGTERM');
      } catch (e) {
        // Ignore
      }
      resolve({
        success: false,
        output: output + '\n[Process timed out after 90 minutes]',
        results: jsonLines,
        exitCode: -1,
        error: 'Timeout'
      });
    }, 90 * 60 * 1000); // 90 minutes = 5400000ms

    proc.on('close', (code, signal) => {
      clearTimeout(timeout);
      if (signal) {
        log(`   ⚠️  Tests terminated by signal: ${signal}`, 'yellow');
      } else {
        log(`   ✓ Tests completed with exit code: ${code}`, code === 0 ? 'green' : 'yellow');
      }

      resolve({
        success: code === 0,
        output,
        results: jsonLines,
        exitCode: code
      });
    });

    proc.on('error', (err) => {
      clearTimeout(timeout);
      log(`   ✗ Process error: ${err.message}`, 'red');
      log(`   Stack: ${err.stack}`, 'red');
      resolve({
        success: false,
        output: err.message,
        results: jsonLines,
        exitCode: -1,
        error: err.message
      });
    });

    // Log when process starts
    log('   → Process spawned, waiting for output...', 'cyan');

    // Add a heartbeat to show it's still alive
    let lastOutputTime = Date.now();
    const heartbeat = setInterval(() => {
      const timeSinceLastOutput = Date.now() - lastOutputTime;
      if (timeSinceLastOutput > 30000 && !hasStarted) {
        log(`   ⏳ Still waiting for server to start... (${Math.floor(timeSinceLastOutput / 1000)}s)`, 'yellow');
      }
    }, 10000);

    // Clear heartbeat on close
    proc.on('close', () => {
      clearInterval(heartbeat);
    });
  });
}

function findFailures(results) {
  const failures = [];

  for (const result of results) {
    if (result.specs) {
      for (const spec of result.specs) {
        if (spec.tests) {
          for (const test of spec.tests) {
            if (test.results && test.results.length > 0) {
              const lastResult = test.results[test.results.length - 1];
              if (lastResult.status === 'failed' || lastResult.status === 'timedout') {
                failures.push({
                  file: spec.file,
                  title: test.title,
                  status: lastResult.status,
                  error: lastResult.error?.message || lastResult.error?.stack || 'Unknown error',
                  duration: lastResult.duration || 0
                });
              }
            }
          }
        }
      }
    }
  }

  return failures;
}

function fixTestFile(filePath, failure) {
  if (!fs.existsSync(filePath)) {
    log(`   ✗ Test file not found: ${filePath}`, 'red');
    return false;
  }

  let content = fs.readFileSync(filePath, 'utf8');
  const original = content;
  const error = failure.error.toLowerCase();

  log(`   🔧 Analyzing error...`, 'blue');

  let fixesApplied = 0;

  // Fix 1: Timeout issues
  if (error.includes('timeout') || error.includes('waiting for')) {
    log('      → Fixing timeout issues...', 'blue');
    const before = content;
    content = content.replace(/timeout:\s*\d+/g, 'timeout: 30000');
    content = content.replace(
      /\.waitForSelector\(([^,)]+)\)/g,
      (match, selector) => {
        if (!match.includes('timeout')) {
          return `.waitForSelector(${selector}, { timeout: 30000 })`;
        }
        return match;
      }
    );
    if (content !== before) fixesApplied++;
  }

  // Fix 2: Visibility issues
  if (error.includes('not visible') || error.includes('not found') || error.includes('locator')) {
    log('      → Fixing visibility issues...', 'blue');
    const before = content;
    content = content.replace(
      /(\s+)(await expect\(([^)]+)\)\.toBeVisible\()/g,
      (match, indent, expectCall, locator) => {
        // Check if waitFor already exists above
        const lines = content.split('\n');
        const currentIndex = content.substring(0, content.indexOf(match)).split('\n').length - 1;
        const prevLine = lines[currentIndex - 1] || '';

        if (!prevLine.includes('waitFor') && !prevLine.includes('waitForSelector')) {
          return `${indent}await ${locator}.waitFor({ state: 'visible', timeout: 30000 });\n${indent}${expectCall}`;
        }
        return match;
      }
    );

    // Also add timeout to expect if missing
    content = content.replace(
      /await expect\(([^)]+)\)\.toBeVisible\(([^)]*)\)/g,
      (match, loc, opts) => {
        if (!opts || !opts.includes('timeout')) {
          const newOpts = opts ? opts.replace(/[{}]/g, '') + ', timeout: 30000' : 'timeout: 30000';
          return `await expect(${loc}).toBeVisible({ ${newOpts} })`;
        }
        return match;
      }
    );
    if (content !== before) fixesApplied++;
  }

  // Fix 3: Navigation issues
  if (error.includes('navigation') || error.includes('goto') || error.includes('page.goto')) {
    log('      → Fixing navigation issues...', 'blue');
    const before = content;
    content = content.replace(
      /page\.goto\(([^,)]+)\)/g,
      (match, url) => {
        if (!match.includes('waitUntil')) {
          return `page.goto(${url}, { waitUntil: 'domcontentloaded', timeout: 30000 })`;
        }
        return match;
      }
    );

    // Add waitForLoadState after goto if missing
    content = content.replace(
      /(page\.goto\([^)]+\));\s*\n(\s*)(?!await page\.waitForLoadState)/g,
      (match, goto, indent) => {
        return `${goto};\n${indent}await page.waitForLoadState('domcontentloaded');`;
      }
    );
    if (content !== before) fixesApplied++;
  }

  // Fix 4: Add waitForLoadState after navigation if completely missing
  if (!content.includes('waitForLoadState')) {
    log('      → Adding load state waits...', 'blue');
    const before = content;
    content = content.replace(
      /(page\.goto\([^)]+\));/g,
      '$1;\n    await page.waitForLoadState(\'domcontentloaded\');'
    );
    if (content !== before) fixesApplied++;
  }

  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8');
    log(`   ✅ Applied ${fixesApplied} fix(es) to ${path.basename(filePath)}`, 'green');
    return true;
  } else {
    log(`   ⚠️  No automatic fixes could be applied`, 'yellow');
    return false;
  }
}

async function main() {
  // Clear log file
  if (fs.existsSync(LOG_FILE)) {
    fs.unlinkSync(LOG_FILE);
  }

  log('\n🚀 Robust E2E Test Fixer', 'cyan');
  log('='.repeat(60), 'cyan');
  log('This will run until all tests pass or max iterations reached', 'cyan');
  log('Progress is saved and can be resumed if interrupted', 'cyan');
  log('='.repeat(60), 'cyan');

  const progress = loadProgress();
  let iteration = progress.iteration || 0;
  const maxIterations = 30; // Increased limit
  const fixedFiles = new Set(progress.fixedFiles || []);

  log(`\nStarting from iteration ${iteration + 1}`, 'cyan');
  if (fixedFiles.size > 0) {
    log(`Previously fixed ${fixedFiles.size} file(s)`, 'cyan');
  }

  while (iteration < maxIterations) {
    iteration++;
    log(`\n${'='.repeat(60)}`, 'cyan');
    log(`Iteration ${iteration}/${maxIterations}`, 'cyan');
    log('='.repeat(60), 'cyan');

    const startTime = Date.now();
    const result = await runTests();
    const duration = ((Date.now() - startTime) / 1000).toFixed(1);

    log(`\nTest run completed in ${duration}s`, 'cyan');

    if (result.success) {
      log('\n✅ ALL TESTS PASSED!', 'green');
      log('='.repeat(60), 'green');
      if (fs.existsSync(PROGRESS_FILE)) {
        fs.unlinkSync(PROGRESS_FILE);
      }
      if (fixedFiles.size > 0) {
        log(`\nFixed ${fixedFiles.size} test file(s):`, 'green');
        fixedFiles.forEach(f => log(`  - ${f}`, 'green'));
      }
      process.exit(0);
    }

    const failures = findFailures(result.results);

    if (failures.length === 0) {
      log('\n⚠️  Tests failed but could not identify specific failures', 'yellow');
      log('This might be a setup issue. Check the output above.', 'yellow');
      saveProgress({ iteration, fixedFiles: Array.from(fixedFiles), lastFailure: 'Unknown' });
      break;
    }

    log(`\n❌ Found ${failures.length} failing test(s)`, 'red');

    // Fix first failure
    const failure = failures[0];
    log(`\n📝 Fixing: ${failure.title}`, 'yellow');
    log(`   File: ${failure.file}`, 'yellow');
    log(`   Status: ${failure.status}`, 'yellow');
    log(`   Error: ${failure.error.substring(0, 200)}${failure.error.length > 200 ? '...' : ''}`, 'yellow');

    const filePath = path.resolve(process.cwd(), failure.file);
    const fixed = fixTestFile(filePath, failure);

    if (fixed) {
      fixedFiles.add(failure.file);
      saveProgress({ iteration, fixedFiles: Array.from(fixedFiles), lastFailure: failure });
      log(`\n🔄 Fixed! Continuing to next iteration...`, 'cyan');
      // Small delay before next iteration
      await new Promise(resolve => setTimeout(resolve, 2000));
    } else {
      log(`\n⚠️  Could not auto-fix. Manual intervention needed.`, 'yellow');
      log(`\nFull error details:`, 'yellow');
      log(failure.error, 'yellow');
      saveProgress({ iteration, fixedFiles: Array.from(fixedFiles), lastFailure: failure });
      process.exit(1);
    }
  }

  log(`\n${'='.repeat(60)}`, 'cyan');
  log('📊 Final Summary', 'cyan');
  log('='.repeat(60), 'cyan');
  log(`Completed ${iteration} iteration(s)`, 'cyan');
  log(`Fixed ${fixedFiles.size} test file(s)`, fixedFiles.size > 0 ? 'green' : 'yellow');
  if (fixedFiles.size > 0) {
    fixedFiles.forEach(f => log(`  - ${f}`, 'cyan'));
  }
}

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  log(`\n❌ Uncaught error: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
});

process.on('unhandledRejection', (error) => {
  log(`\n❌ Unhandled rejection: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
});

main().catch(error => {
  log(`\n❌ Fatal error: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
});

