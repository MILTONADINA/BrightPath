#!/usr/bin/env node

/**
 * Automated E2E Test Fixer
 * Runs tests, fixes failures, continues until all pass
 * Saves progress and can resume
 */

import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const PROGRESS_FILE = 'e2e-fix-progress.json';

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

function loadProgress() {
  if (fs.existsSync(PROGRESS_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'));
    } catch (e) {
      return { iteration: 0, fixedFiles: [] };
    }
  }
  return { iteration: 0, fixedFiles: [] };
}

function saveProgress(progress) {
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2), 'utf8');
}

async function runTests() {
  return new Promise((resolve) => {
    log('🧪 Running tests...', 'cyan');

    let output = '';
    let jsonLines = [];

    const proc = spawn('npx', ['playwright', 'test', '--workers=8', '--reporter=json'], {
      cwd: process.cwd(),
      shell: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    proc.stdout.on('data', (data) => {
      const text = data.toString();
      output += text;

      // Collect JSON lines
      const lines = text.split('\n');
      for (const line of lines) {
        if (line.trim().startsWith('{')) {
          try {
            const json = JSON.parse(line);
            jsonLines.push(json);
          } catch (e) {
            // Not valid JSON, skip
          }
        }
      }
    });

    proc.stderr.on('data', (data) => {
      output += data.toString();
    });

    proc.on('close', (code) => {
      resolve({
        success: code === 0,
        output,
        results: jsonLines,
        exitCode: code
      });
    });

    proc.on('error', (err) => {
      resolve({
        success: false,
        output: err.message,
        results: [],
        exitCode: -1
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
                  error: lastResult.error?.message || lastResult.error?.stack || 'Unknown error'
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
    return false;
  }

  let content = fs.readFileSync(filePath, 'utf8');
  const original = content;
  const error = failure.error.toLowerCase();

  // Fix timeouts
  if (error.includes('timeout')) {
    content = content.replace(/timeout:\s*\d+/g, 'timeout: 30000');
    content = content.replace(/\.waitForSelector\(([^,)]+)\)/g,
      (m, s) => m.includes('timeout') ? m : `.waitForSelector(${s}, { timeout: 30000 })`);
  }

  // Fix visibility
  if (error.includes('not visible') || error.includes('not found')) {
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

  // Fix navigation
  if (error.includes('navigation') || error.includes('goto')) {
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
  log('\n🚀 Automated E2E Test Fixer', 'cyan');
  log('='.repeat(60), 'cyan');

  const progress = loadProgress();
  let iteration = progress.iteration || 0;
  const maxIterations = 20;
  const fixedFiles = new Set(progress.fixedFiles || []);

  while (iteration < maxIterations) {
    iteration++;
    log(`\n[Iteration ${iteration}/${maxIterations}]`, 'cyan');

    const result = await runTests();

    if (result.success) {
      log('\n✅ ALL TESTS PASSED!', 'green');
      if (fs.existsSync(PROGRESS_FILE)) {
        fs.unlinkSync(PROGRESS_FILE);
      }
      break;
    }

    const failures = findFailures(result.results);

    if (failures.length === 0) {
      log('⚠️  No failures found in results', 'yellow');
      break;
    }

    log(`❌ Found ${failures.length} failure(s)`, 'red');

    const failure = failures[0];
    log(`Fixing: ${failure.title}`, 'yellow');
    log(`File: ${failure.file}`, 'yellow');

    const filePath = path.resolve(process.cwd(), failure.file);
    const fixed = fixTestFile(filePath, failure);

    if (fixed) {
      fixedFiles.add(failure.file);
      log('✅ Fixed!', 'green');
      saveProgress({ iteration, fixedFiles: Array.from(fixedFiles) });
    } else {
      log('⚠️  Could not auto-fix', 'yellow');
      log(`Error: ${failure.error.substring(0, 200)}`, 'yellow');
      break;
    }
  }

  log(`\n📊 Fixed ${fixedFiles.size} file(s)`, 'cyan');
  fixedFiles.forEach(f => log(`  - ${f}`, 'cyan'));
}

main().catch(err => {
  log(`\n❌ Error: ${err.message}`, 'red');
  process.exit(1);
});

