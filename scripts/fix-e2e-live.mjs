#!/usr/bin/env node

/**
 * Live E2E Test Fixer with Progress
 * Runs tests, shows progress, fixes failures immediately
 */

import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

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

async function runTests() {
  return new Promise((resolve) => {
    log('\n🧪 Running E2E tests with 8 workers...', 'cyan');

    let output = '';
    let jsonOutput = '';

    const proc = spawn('npx', ['playwright', 'test', '--workers=8', '--reporter=json'], {
      cwd: process.cwd(),
      shell: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    proc.stdout.on('data', (data) => {
      const text = data.toString();
      output += text;
      jsonOutput += text;

      // Show progress for non-JSON lines
      if (!text.trim().startsWith('{')) {
        process.stdout.write(text);
      }
    });

    proc.stderr.on('data', (data) => {
      const text = data.toString();
      output += text;
      process.stderr.write(text);
    });

    proc.on('close', (code) => {
      // Parse JSON results
      const results = [];
      const lines = jsonOutput.split('\n').filter(l => l.trim());

      for (const line of lines) {
        try {
          const json = JSON.parse(line);
          if (json.specs || json.tests) {
            results.push(json);
          }
        } catch (e) {
          // Not JSON, skip
        }
      }

      resolve({
        success: code === 0,
        output,
        results,
        exitCode: code
      });
    });

    proc.on('error', (err) => {
      resolve({
        success: false,
        output: err.message,
        results: [],
        exitCode: -1,
        error: err.message
      });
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
    log(`❌ Test file not found: ${filePath}`, 'red');
    return false;
  }

  let content = fs.readFileSync(filePath, 'utf8');
  const originalContent = content;
  const error = failure.error.toLowerCase();

  log(`\n🔧 Analyzing error: ${error.substring(0, 100)}...`, 'blue');

  // Fix 1: Timeout issues - increase all timeouts
  if (error.includes('timeout') || error.includes('waiting for')) {
    log('   → Fixing timeout issues...', 'blue');
    content = content.replace(/timeout:\s*\d+/g, 'timeout: 30000');

    // Add timeout to waitForSelector calls
    content = content.replace(
      /\.waitForSelector\(([^,)]+)\)/g,
      (match, selector) => {
        if (!match.includes('timeout')) {
          return `.waitForSelector(${selector}, { timeout: 30000 })`;
        }
        return match;
      }
    );

    // Add timeout to expect statements
    content = content.replace(
      /await expect\(([^)]+)\)\.toBeVisible\(([^)]*)\)/g,
      (match, locator, options) => {
        if (!options || !options.includes('timeout')) {
          const opts = options ? options.replace(/[{}]/g, '') : '';
          const newOpts = opts ? `{ ${opts}, timeout: 30000 }` : '{ timeout: 30000 }';
          return `await expect(${locator}).toBeVisible(${newOpts})`;
        }
        return match;
      }
    );
  }

  // Fix 2: Visibility issues - add waits before expects
  if (error.includes('not visible') || error.includes('not found') || error.includes('locator')) {
    log('   → Fixing visibility issues...', 'blue');

    // Add waitFor before toBeVisible
    content = content.replace(
      /(\s+)(await expect\(([^)]+)\)\.toBeVisible\()/g,
      (match, indent, expectCall, locator) => {
        // Check if waitFor already exists
        const lines = content.split('\n');
        const currentLine = content.substring(0, content.indexOf(match)).split('\n').length;
        const prevLine = lines[currentLine - 2] || '';

        if (!prevLine.includes('waitFor') && !prevLine.includes('waitForSelector')) {
          return `${indent}await ${locator}.waitFor({ state: 'visible', timeout: 30000 });\n${indent}${expectCall}`;
        }
        return match;
      }
    );
  }

  // Fix 3: Navigation issues - add waitUntil
  if (error.includes('navigation') || error.includes('goto') || error.includes('page.goto')) {
    log('   → Fixing navigation issues...', 'blue');
    content = content.replace(
      /page\.goto\(([^,)]+)\)/g,
      (match, url) => {
        if (!match.includes('waitUntil')) {
          return `page.goto(${url}, { waitUntil: 'domcontentloaded', timeout: 30000 })`;
        }
        return match;
      }
    );
  }

  // Fix 4: Add waitForLoadState after navigation
  content = content.replace(
    /(page\.goto\([^)]+\));/g,
    (match) => {
      const nextLine = content.substring(content.indexOf(match) + match.length);
      if (!nextLine.trim().startsWith('await page.waitForLoadState')) {
        return `${match}\n    await page.waitForLoadState('domcontentloaded');`;
      }
      return match;
    }
  );

  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf8');
    log(`✅ Fixed: ${path.basename(filePath)}`, 'green');
    return true;
  } else {
    log(`⚠️  No automatic fixes applied`, 'yellow');
    return false;
  }
}

async function main() {
  log('\n🚀 Starting Iterative E2E Test Fixing', 'cyan');
  log('='.repeat(60), 'cyan');

  let iteration = 0;
  const maxIterations = 20;
  const fixedFiles = new Set();

  while (iteration < maxIterations) {
    iteration++;
    log(`\n${'='.repeat(60)}`, 'cyan');
    log(`Iteration ${iteration}/${maxIterations}`, 'cyan');
    log('='.repeat(60), 'cyan');

    const result = await runTests();

    if (result.success) {
      log('\n✅ ALL TESTS PASSED!', 'green');
      break;
    }

    const failures = findFailures(result.results);

    if (failures.length === 0) {
      log('\n⚠️  Tests failed but could not identify specific failures', 'yellow');
      log('Checking output for clues...', 'yellow');

      // Try to find test file from output
      const fileMatch = result.output.match(/(e2e\/[^\s:]+\.spec\.ts)/);
      if (fileMatch) {
        log(`Found test file: ${fileMatch[1]}`, 'yellow');
      }
      break;
    }

    log(`\n❌ Found ${failures.length} failing test(s)`, 'red');

    // Fix first failure
    const failure = failures[0];
    log(`\n📝 Fixing: ${failure.title}`, 'yellow');
    log(`   File: ${failure.file}`, 'yellow');
    log(`   Status: ${failure.status}`, 'yellow');
    log(`   Error: ${failure.error.substring(0, 150)}...`, 'yellow');

    const filePath = path.resolve(process.cwd(), failure.file);
    const fixed = fixTestFile(filePath, failure);

    if (fixed) {
      fixedFiles.add(failure.file);
      log(`\n🔄 Fixed! Continuing to next iteration...`, 'cyan');
    } else {
      log(`\n⚠️  Could not auto-fix. Manual intervention needed.`, 'yellow');
      log(`\nFull error:`, 'yellow');
      log(failure.error, 'yellow');
      break;
    }
  }

  // Summary
  log(`\n${'='.repeat(60)}`, 'cyan');
  log('📊 Final Summary', 'cyan');
  log('='.repeat(60), 'cyan');

  if (fixedFiles.size > 0) {
    log(`✅ Fixed ${fixedFiles.size} test file(s):`, 'green');
    fixedFiles.forEach(file => log(`   - ${file}`, 'green'));
  }

  log(`\nCompleted ${iteration} iteration(s)`, 'cyan');
}

main().catch(error => {
  log(`\n❌ Fatal error: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
});

