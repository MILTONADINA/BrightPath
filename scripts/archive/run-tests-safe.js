#!/usr/bin/env node
/**
 * Safe test runner that prevents hanging and provides clear output
 * Uses proper timeouts and error handling
 */

import { execSync } from 'child_process';
import { setTimeout } from 'timers/promises';

const MAX_TEST_TIME = 5 * 60 * 1000; // 5 minutes max
const TEST_TIMEOUT = 30 * 1000; // 30 seconds per test

console.log('🧪 Running tests with safe timeouts...\n');

try {
  const startTime = Date.now();

  // Run tests with explicit timeout and no hanging
  const command = `npm run test:quick 2>&1`;

  console.log('Executing: npm run test:quick\n');
  console.log('─'.repeat(80));

  const output = execSync(command, {
    encoding: 'utf-8',
    maxBuffer: 10 * 1024 * 1024, // 10MB buffer
    timeout: MAX_TEST_TIME,
    stdio: 'inherit',
    // Kill signal to ensure process terminates
    killSignal: 'SIGTERM',
  });

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log('\n' + '─'.repeat(80));
  console.log(`✅ Tests completed in ${duration}s`);

  // Force exit to prevent hanging
  process.exit(0);

} catch (error) {
  console.error('\n❌ Test execution failed or timed out');
  console.error('Error:', error.message);
  // Force exit on error
  process.exit(1);
}

