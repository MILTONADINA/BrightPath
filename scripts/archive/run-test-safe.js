#!/usr/bin/env node
/**
 * Safe test runner that ensures commands don't hang
 * Handles timeouts and ensures proper cleanup
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

// Get test file from command line args
const testFile = process.argv[2] || '';
const timeout = 60000; // 60 second timeout

console.log(`Running test: ${testFile || 'all tests'}`);
console.log(`Timeout: ${timeout}ms`);

const vitestArgs = [
  'run',
  '--no-coverage',
  '--reporter=basic',
  '--run',
  '--no-watch',
  '--bail=0',
];

if (testFile) {
  vitestArgs.push(testFile);
}

const child = spawn('npx', ['vitest', ...vitestArgs], {
  cwd: projectRoot,
  stdio: ['inherit', 'pipe', 'pipe'], // Pipe stdout/stderr to handle output
  shell: true,
  env: {
    ...process.env,
    FORCE_COLOR: '1',
    CI: 'false',
    NODE_ENV: 'test',
  },
});

// Forward output
child.stdout?.on('data', (data) => {
  process.stdout.write(data);
});

child.stderr?.on('data', (data) => {
  process.stderr.write(data);
});

// Set timeout
const timeoutId = setTimeout(() => {
  console.error('\n❌ Test execution timed out after 60 seconds');
  child.kill('SIGTERM');
  process.exit(1);
}, timeout);

// Handle process exit
child.on('exit', (code, signal) => {
  clearTimeout(timeoutId);
  if (signal === 'SIGTERM' || signal === 'SIGKILL') {
    console.error('\n❌ Test process was terminated');
    process.exit(1);
  } else if (code === 0) {
    console.log('\n✅ Tests completed successfully');
    // Force exit after a short delay to ensure cleanup
    setTimeout(() => process.exit(0), 100);
  } else {
    console.log(`\n❌ Tests failed with exit code ${code}`);
    setTimeout(() => process.exit(code || 1), 100);
  }
});

// Handle errors
child.on('error', (error) => {
  clearTimeout(timeoutId);
  console.error('\n❌ Error running tests:', error.message);
  process.exit(1);
});

// Handle signals
process.on('SIGINT', () => {
  clearTimeout(timeoutId);
  child.kill('SIGTERM');
  process.exit(130);
});

process.on('SIGTERM', () => {
  clearTimeout(timeoutId);
  child.kill('SIGTERM');
  process.exit(130);
});

