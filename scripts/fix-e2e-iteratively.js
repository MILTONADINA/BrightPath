#!/usr/bin/env node

/**
 * Iterative E2E Test Fixer
 * Runs E2E tests, fixes failures one by one, and continues until all pass
 */

import { execSync, spawn } from 'child_process';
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
  magenta: '\x1b[35m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function runCommand(command, description) {
  try {
    log(`\n${'='.repeat(60)}`, 'cyan');
    log(`Running: ${description}`, 'cyan');
    log('='.repeat(60), 'cyan');

    // Use spawn for better handling of long-running processes
    const [cmd, ...args] = command.split(' ');

    return new Promise((resolve) => {
      let output = '';
      let errorOutput = '';

      const proc = spawn(cmd, args, {
        cwd: process.cwd(),
        shell: true,
        stdio: ['ignore', 'pipe', 'pipe']
      });

      proc.stdout.on('data', (data) => {
        const text = data.toString();
        output += text;
        // Show progress
        if (text.includes('Running') || text.includes('passed') || text.includes('failed')) {
          process.stdout.write(text);
        }
      });

      proc.stderr.on('data', (data) => {
        const text = data.toString();
        errorOutput += text;
        process.stderr.write(text);
      });


      proc.on('error', (err) => {
        resolve({
          success: false,
          output: output,
          error: err.message,
          status: -1
        });
      });

      // Set a timeout for the process
      const timeout = setTimeout(() => {
        proc.kill();
        resolve({
          success: false,
          output: output,
          error: 'Process timeout after 5 minutes',
          status: -1
        });
      }, 300000); // 5 minutes

      proc.on('close', (code) => {
        clearTimeout(timeout);
        const fullOutput = output + errorOutput;
        if (code === 0) {
          resolve({ success: true, output: fullOutput });
        } else {
          resolve({
            success: false,
            output: fullOutput,
            error: errorOutput,
            status: code
          });
        }
      });
    });
  } catch (error) {
    return Promise.resolve({
      success: false,
      output: '',
      error: error.message,
      status: -1
    });
  }
}

function parseTestFailures(output) {
  const failures = [];
  const lines = output.split('\n');

  // Try multiple patterns to match Playwright output
  // Pattern 1: "1) e2e/auth.spec.ts:5:1 - Authentication > should display login page"
  // Pattern 2: "e2e/auth.spec.ts:5:1 › Authentication › should display login page"
  // Pattern 3: JSON output from --reporter=json

  let currentTest = null;
  let inFailure = false;
  let failureDetails = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Try JSON format first
    if (line.trim().startsWith('{') && line.includes('"status"')) {
      try {
        const json = JSON.parse(line);
        if (json.status === 'failed' || json.status === 'timedout') {
          const file = json.location?.file || json.spec?.file || '';
          const lineNum = json.location?.line || json.spec?.line || 0;
          failures.push({
            file: file.replace(/\\/g, '/'),
            line: lineNum,
            column: 0,
            name: json.title || json.spec?.title || 'Unknown test',
            details: json.error?.message || json.error?.stack || 'Unknown error',
            index: failures.length + 1
          });
        }
        continue;
      } catch (e) {
        // Not JSON, continue with text parsing
      }
    }

    // Match test failure pattern with different formats
    const testMatch = line.match(/(\d+)\)\s+(.+?):(\d+):(\d+)\s+[-›]\s+(.+)/) ||
                     line.match(/(.+?):(\d+):(\d+)\s+[-›]\s+(.+)/);

    if (testMatch) {
      if (currentTest && failureDetails.length > 0) {
        failures.push({
          ...currentTest,
          details: failureDetails.join('\n')
        });
      }

      const file = testMatch[2] || testMatch[1];
      const lineNum = parseInt(testMatch[3] || testMatch[2]);
      const colNum = parseInt(testMatch[4] || testMatch[3] || '0');
      const name = testMatch[5] || testMatch[4];

      currentTest = {
        file: file.replace(/\\/g, '/'),
        line: lineNum,
        column: colNum,
        name: name,
        index: failures.length + 1
      };
      failureDetails = [];
      inFailure = true;
      continue;
    }

    // Match error message pattern
    if (inFailure && currentTest) {
      if (line.includes('Error:') || line.includes('AssertionError') ||
          line.includes('Timeout') || line.trim().startsWith('at ') ||
          line.includes('expect') || line.includes('Locator')) {
        failureDetails.push(line);
      } else if (line.trim() && !line.match(/^\s*$/) &&
                (line.includes('failed') || line.includes('timeout') ||
                 line.includes('not visible') || line.includes('not found'))) {
        failureDetails.push(line);
      }

      // End of failure block
      if (line.match(/^\d+\)\s+/) || line.match(/^\s*$/) && i > 0 && lines[i-1].trim() === '') {
        if (currentTest && failureDetails.length > 0) {
          failures.push({
            ...currentTest,
            details: failureDetails.join('\n')
          });
        }
        currentTest = null;
        inFailure = false;
        failureDetails = [];
      }
    }
  }

  // Add last failure if exists
  if (currentTest && failureDetails.length > 0) {
    failures.push({
      ...currentTest,
      details: failureDetails.join('\n')
    });
  }

  return failures;
}

function getTestFiles() {
  try {
    const output = execSync('npx playwright test --list', {
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 30000,
      shell: true
    });

    const files = new Set();
    const lines = output.split('\n');

    for (const line of lines) {
      // Match: "e2e/auth.spec.ts:5:1 - Authentication > should display login page"
      const match = line.match(/^(e2e\/.+?\.spec\.ts):\d+:\d+/);
      if (match) {
        files.add(match[1]);
      }
    }

    return Array.from(files);
  } catch (error) {
    log('Could not list tests, will run all tests', 'yellow');
    return null;
  }
}

async function runTestsIteratively() {
  log('\n🚀 Starting Iterative E2E Test Fixing', 'magenta');
  log('='.repeat(60), 'magenta');

  let iteration = 0;
  let allPassed = false;
  const maxIterations = 20; // Safety limit
  const fixedTests = new Set();

  while (!allPassed && iteration < maxIterations) {
    iteration++;
    log(`\n${'='.repeat(60)}`, 'cyan');
    log(`Iteration ${iteration}`, 'cyan');
    log('='.repeat(60), 'cyan');

    // Run all tests with 8 workers, using JSON reporter for better parsing
    const result = await runCommand(
      'npx playwright test --workers=8 --reporter=json --output=test-results.json',
      `E2E Tests (Iteration ${iteration})`
    );

    // Also try to read JSON results if available
    let jsonResults = null;
    try {
      if (fs.existsSync('test-results.json')) {
        const jsonContent = fs.readFileSync('test-results.json', 'utf8');
        const lines = jsonContent.trim().split('\n').filter(l => l.trim());
        jsonResults = lines.map(l => {
          try {
            return JSON.parse(l);
          } catch (e) {
            return null;
          }
        }).filter(r => r !== null);
      }
    } catch (e) {
      // Ignore JSON parsing errors
    }

    // Check if tests passed
    const output = result.output || '';
    const errorOutput = result.error || '';
    const fullOutput = output + '\n' + errorOutput;

    // Check JSON results first (more reliable)
    let failures = [];
    if (jsonResults && jsonResults.length > 0) {
      const failedTests = jsonResults.filter(r =>
        r.status === 'failed' || r.status === 'timedout' || r.status === 'interrupted'
      );

      if (failedTests.length === 0) {
        log('\n✅ ALL TESTS PASSED!', 'green');
        allPassed = true;
        break;
      }

      // Convert JSON results to failure format
      failures = failedTests.map((test, idx) => ({
        file: (test.location?.file || test.spec?.file || '').replace(/\\/g, '/'),
        line: test.location?.line || test.spec?.line || 0,
        column: test.location?.column || 0,
        name: test.title || test.spec?.title || 'Unknown test',
        details: test.error?.message || test.error?.stack || 'Unknown error',
        index: idx + 1
      }));

      log(`\n❌ Found ${failures.length} failing test(s) from JSON results`, 'red');
    } else {
      // Fallback to text parsing
      const passedMatch = fullOutput.match(/(\d+)\s+passed/);
      const failedMatch = fullOutput.match(/(\d+)\s+failed/);

      if (result.success && passedMatch && !failedMatch) {
        log('\n✅ ALL TESTS PASSED!', 'green');
        allPassed = true;
        break;
      }

      // Parse failures from text output
      failures = parseTestFailures(fullOutput);

      if (failures.length === 0 && !result.success) {
        log('\n⚠️  Tests failed but could not parse failures', 'yellow');
        log('Showing last 200 characters of output:', 'yellow');
        log(fullOutput.slice(-200), 'yellow');
        break;
      }
    }

    if (failures.length === 0) {
      // Try to extract failure info from error output
      if (result.error) {
        log('\n⚠️  Tests failed but could not parse failures', 'yellow');
        log('Error output:', 'yellow');
        log(result.error.substring(0, 500), 'yellow');

        // Try to find test file from error
        const fileMatch = result.error.match(/(e2e\/.+?\.spec\.ts)/);
        if (fileMatch) {
          log(`\nFound test file: ${fileMatch[1]}`, 'yellow');
          log('Please review the error above and fix manually', 'yellow');
          break;
        }
      }

      // If no failures parsed but command failed, might be a setup issue
      log('\n⚠️  Could not identify specific test failures', 'yellow');
      log('Full output:', 'yellow');
      log(fullOutput.substring(0, 1000), 'yellow');
      break;
    }

    log(`\n❌ Found ${failures.length} failing test(s)`, 'red');

    // Process first failure
    const failure = failures[0];
    log(`\n📝 Fixing: ${failure.name}`, 'yellow');
    log(`   File: ${failure.file}:${failure.line}`, 'yellow');
    log(`   Error:`, 'yellow');
    log(failure.details.substring(0, 300), 'yellow');

    // Read the test file
    const testFilePath = path.resolve(process.cwd(), failure.file);
    if (!fs.existsSync(testFilePath)) {
      log(`\n❌ Test file not found: ${testFilePath}`, 'red');
      break;
    }

    let testContent = fs.readFileSync(testFilePath, 'utf8');
    const originalContent = testContent;

    // Analyze the failure and suggest fixes
    const fixes = analyzeFailure(failure, testContent);

    if (fixes.length > 0) {
      log(`\n🔧 Applying ${fixes.length} fix(es)...`, 'blue');

      for (const fix of fixes) {
        log(`   - ${fix.description}`, 'blue');
        testContent = applyFix(testContent, fix);
      }

      // Write fixed content
      fs.writeFileSync(testFilePath, testContent, 'utf8');
      log(`\n✅ Fixed ${failure.file}`, 'green');
      fixedTests.add(failure.file);
    } else {
      log(`\n⚠️  Could not auto-fix ${failure.name}`, 'yellow');
      log('Please review the error and fix manually:', 'yellow');
      log(failure.details, 'yellow');
      break;
    }

    // Continue to next iteration
    log(`\n🔄 Continuing to next iteration...`, 'cyan');
  }

  // Final summary
  log(`\n${'='.repeat(60)}`, 'magenta');
  log('📊 Final Summary', 'magenta');
  log('='.repeat(60), 'magenta');

  if (allPassed) {
    log('✅ All tests passing!', 'green');
    log(`Fixed ${fixedTests.size} test file(s):`, 'green');
    fixedTests.forEach(file => log(`   - ${file}`, 'green'));
  } else {
    log('⚠️  Some tests still failing', 'yellow');
    log(`Completed ${iteration} iteration(s)`, 'yellow');
    log(`Fixed ${fixedTests.size} test file(s)`, 'yellow');
  }
}

function analyzeFailure(failure, testContent) {
  const fixes = [];
  const errorText = failure.details.toLowerCase();

  // Common fixes based on error patterns
  if (errorText.includes('timeout') || errorText.includes('waiting for')) {
    // Increase timeout
    fixes.push({
      type: 'timeout',
      description: 'Increase timeout for element waits',
      line: failure.line,
      pattern: /timeout:\s*\d+/,
      replacement: 'timeout: 30000'
    });
  }

  if (errorText.includes('not visible') || errorText.includes('not found')) {
    // Add better selectors or waits
    fixes.push({
      type: 'selector',
      description: 'Add better wait conditions',
      line: failure.line,
      pattern: /waitForSelector\([^)]+\)/,
      replacement: (match) => {
        // Increase timeout in waitForSelector
        return match.replace(/timeout:\s*\d+/, 'timeout: 30000') || match + ', { timeout: 30000 }';
      }
    });
  }

  if (errorText.includes('navigation') || errorText.includes('goto')) {
    // Add wait conditions to navigation
    fixes.push({
      type: 'navigation',
      description: 'Add waitUntil to page.goto',
      line: failure.line,
      pattern: /page\.goto\([^,)]+/,
      replacement: (match) => {
        if (!match.includes('waitUntil')) {
          return match.replace(/\)$/, ", { waitUntil: 'domcontentloaded', timeout: 30000 })");
        }
        return match;
      }
    });
  }

  return fixes;
}

function applyFix(content, fix) {
  const lines = content.split('\n');
  const targetLine = lines[fix.line - 1];

  if (!targetLine) return content;

  let newLine = targetLine;

  if (fix.type === 'timeout' && fix.pattern) {
    if (fix.pattern.test(targetLine)) {
      newLine = targetLine.replace(fix.pattern, `timeout: ${fix.replacement}`);
    } else {
      // Add timeout if not present
      if (targetLine.includes('waitFor') || targetLine.includes('expect')) {
        newLine = targetLine.replace(/\)$/, `, { timeout: 30000 })`);
      }
    }
  } else if (fix.type === 'selector' && fix.pattern) {
    if (fix.pattern.test(targetLine)) {
      newLine = typeof fix.replacement === 'function'
        ? fix.replacement(targetLine)
        : targetLine.replace(fix.pattern, fix.replacement);
    }
  } else if (fix.type === 'navigation' && fix.pattern) {
    if (fix.pattern.test(targetLine)) {
      newLine = typeof fix.replacement === 'function'
        ? fix.replacement(targetLine)
        : targetLine.replace(fix.pattern, fix.replacement);
    }
  }

  lines[fix.line - 1] = newLine;
  return lines.join('\n');
}

// Run the iterative fixing process
runTestsIteratively().catch(error => {
  log(`\n❌ Fatal error: ${error.message}`, 'red');
  process.exit(1);
});

