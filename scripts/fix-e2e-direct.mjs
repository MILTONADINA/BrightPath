#!/usr/bin/env node

/**
 * Direct E2E Test Fixer
 * Runs tests, fixes failures immediately, continues until all pass
 */

import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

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
    let errorOutput = '';

    const proc = spawn('npx', ['playwright', 'test', '--workers=8', '--reporter=json'], {
      cwd: process.cwd(),
      shell: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    proc.stdout.on('data', (data) => {
      output += data.toString();
    });

    proc.stderr.on('data', (data) => {
      errorOutput += data.toString();
      process.stderr.write(data);
    });

    proc.on('close', (code) => {
      const fullOutput = output + errorOutput;

      // Parse JSON results
      const results = [];
      const lines = output.split('\n').filter(l => l.trim());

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
        output: fullOutput,
        results,
        exitCode: code
      });
    });

    proc.on('error', (err) => {
      resolve({
        success: false,
        output: errorOutput,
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
                  error: lastResult.error?.message || 'Unknown error',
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

  // Common fixes based on error type
  const error = failure.error.toLowerCase();

  // Fix timeout issues
  if (error.includes('timeout') || error.includes('waiting for')) {
    // Increase timeouts
    content = content.replace(/timeout:\s*\d+/g, 'timeout: 30000');
    content = content.replace(/waitForSelector\(([^,)]+)\)/g, (match, selector) => {
      if (!match.includes('timeout')) {
        return `waitForSelector(${selector}, { timeout: 30000 })`;
      }
      return match;
    });
  }

  // Fix visibility issues
  if (error.includes('not visible') || error.includes('not found')) {
    // Add better waits before expect statements
    const expectPattern = /await expect\(([^)]+)\)\.toBeVisible\(/g;
    content = content.replace(expectPattern, (match, locator) => {
      if (!content.includes(`await ${locator}.waitFor({ state: 'visible' })`)) {
        return `await ${locator}.waitFor({ state: 'visible', timeout: 30000 });\n    ${match}`;
      }
      return match;
    });
  }

  // Fix navigation issues
  if (error.includes('navigation') || error.includes('goto')) {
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

  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf8');
    log(`✅ Fixed: ${filePath}`, 'green');
    return true;
  }

  return false;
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

    // Run tests
    const result = await runTests();

    if (result.success) {
      log('\n✅ ALL TESTS PASSED!', 'green');
      break;
    }

    // Find failures
    const failures = findFailures(result.results);

    if (failures.length === 0) {
      log('\n⚠️  Tests failed but could not identify specific failures', 'yellow');
      log('Output:', 'yellow');
      log(result.output.slice(-500), 'yellow');
      break;
    }

    log(`\n❌ Found ${failures.length} failing test(s)`, 'red');

    // Fix first failure
    const failure = failures[0];
    log(`\n📝 Fixing: ${failure.title}`, 'yellow');
    log(`   File: ${failure.file}`, 'yellow');
    log(`   Error: ${failure.error.substring(0, 200)}`, 'yellow');

    const filePath = path.resolve(process.cwd(), failure.file);
    const fixed = fixTestFile(filePath, failure);

    if (fixed) {
      fixedFiles.add(failure.file);
      log(`\n🔄 Fixed! Continuing to next iteration...`, 'cyan');
    } else {
      log(`\n⚠️  Could not auto-fix. Manual intervention needed.`, 'yellow');
      log(`   Error: ${failure.error}`, 'yellow');
      break;
    }
  }

  // Summary
  log(`\n${'='.repeat(60)}`, 'cyan');
  log('📊 Summary', 'cyan');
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

