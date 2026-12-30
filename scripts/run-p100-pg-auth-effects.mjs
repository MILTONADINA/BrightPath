#!/usr/bin/env node
// INV-CONC-001 / INV-CONTRACT-012 / INV-VERIFY-001,002,008,014,097.
// Bounded companion to run-r124-finance-postgres-regression.sh; no CI wiring edits.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync } from 'node:fs';
import { createRequire } from 'node:module';

import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const floors = new Map([
  ['src/auth/bff-session-store.integration.spec.ts', 40],
  ['src/auth/adr007-preprincipal-effect-cardinality.spec.ts', 13],
]);
const mutations = ['login-consumption', 'refresh-owner', 'historical-logout', 'login-epoch'];

export function validateReport(report, status) {
  assert.equal(status, 0, 'Jest exit must be zero');
  assert.equal(report.success, true, 'Jest success must be true');
  assert.equal(report.numFailedTests, 0, 'failed tests');
  assert.equal(report.numPendingTests, 0, 'pending tests');
  assert.equal(report.numTodoTests, 0, 'todo tests');
  assert.equal(report.numRuntimeErrorTestSuites, 0, 'runtime errors');
  assert.equal(report.numFailedTestSuites, 0, 'failed suites');
  assert.equal(report.numPassedTestSuites, floors.size, 'passed suites');
  assert.equal(report.numTotalTestSuites, floors.size, 'total suites');
  assert.equal(report.testResults.length, floors.size, 'enumerated suites');
  let total = 0;
  for (const [file, floor] of floors) {
    const suites = report.testResults.filter((item) => item.name === join(root, 'backend', file));
    assert.equal(suites.length, 1, `missing/duplicate suite: ${file}`);
    const suite = suites[0];
    assert.equal(suite.status, 'passed', `suite status: ${file}`);
    assert.ok(suite.assertionResults.length >= floor, `test floor ${floor}: ${file}`);
    for (const test of suite.assertionResults) assert.equal(test.status, 'passed', test.fullName);
    total += suite.assertionResults.length;
  }
  assert.equal(report.numTotalTests, total, 'declared total differs from enumeration');
  assert.equal(report.numPassedTests, total, 'declared passes differ from enumeration');
  return total;
}

function main() {
  const args = process.argv.slice(2);
  const mutation = args.length === 2 && args[0] === '--mutation' ? args[1] : '';
  if ((args.length && !mutation) || (mutation && !mutations.includes(mutation)))
    throw new Error(
      'Usage: node scripts/run-p100-pg-auth-effects.mjs [--mutation login-consumption|refresh-owner|historical-logout|login-epoch]'
    );
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR };
  const exec = (command, commandArgs, options = {}) =>
    spawnSync(command, commandArgs, {
      cwd: root,
      env,
      encoding: 'utf8',
      timeout: 120000,
      ...options,
    });
  const checked = (command, commandArgs, options) => {
    const result = exec(command, commandArgs, options);
    if (result.status !== 0)
      throw new Error(
        `${command} failed (exit ${result.status}): ${result.stderr || result.error || result.stdout}`
      );
    return result.stdout.trim();
  };
  checked('docker', ['info', '--format', '{{.ServerVersion}}']);
  const image = 'postgres:17-alpine';
  if (exec('docker', ['image', 'inspect', image]).status !== 0) checked('docker', ['pull', image]);
  const token = randomBytes(12).toString('hex');
  const name = `bp-job-pg-auth-${token}`;
  // Deliberately retained run evidence and receipts, not disposable scratch.
  const runDir = mkdtempSync(join(root, 'docs/evidence/bp-job-pg-auth-'));
  const output = join(runDir, 'jest.json');
  let id;
  let failure;
  try {
    id = checked('docker', [
      'run',
      '--detach',
      '--rm',
      '--name',
      name,
      '--label',
      `com.brightpath.job=${token}`,
      '--publish',
      '127.0.0.1::5432',
      '--env',
      'POSTGRES_USER=proof',
      '--env',
      'POSTGRES_PASSWORD=bff-synthetic-only',
      '--env',
      'POSTGRES_DB=brightpath_bff_session_test',
      image,
    ]);
    const portOutput = checked('docker', ['port', id, '5432/tcp']);
    assert.match(portOutput, /^127\.0\.0\.1:[0-9]+$/);
    const port = portOutput.split(':')[1];
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      if (
        exec('docker', [
          'exec',
          id,
          'pg_isready',
          '-h',
          '127.0.0.1',
          '-U',
          'proof',
          '-d',
          'brightpath_bff_session_test',
        ]).status === 0
      ) {
        ready = true;
        break;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
    }
    assert.ok(ready, 'owned PostgreSQL did not become ready');
    console.log(`SOURCE_COMMIT=${checked('git', ['rev-parse', 'HEAD'])}`);
    console.log(
      `OWNED_POSTGRES=${image} image=${checked('docker', ['image', 'inspect', image, '--format', '{{.Id}}'])} loopback=true`
    );
    for (const file of [...floors.keys()]
      .map((path) => `backend/${path}`)
      .concat([
        'backend/test/support/bff-response-loss.spec-helper.ts',
        'backend/test/support/bff-restart-process.spec-helper.ts',
        'supabase/migrations/20260906020000_durable_bff_sessions.sql',
        'scripts/run-p100-pg-auth-effects.mjs',
      ]))
      console.log(
        `INPUT_SHA256 ${file} ${createHash('sha256')
          .update(readFileSync(join(root, file)))
          .digest('hex')}`
      );
    const require = createRequire(join(root, 'backend/package.json'));
    const tslib = readdirSync(join(root, 'node_modules/.pnpm')).find(
      (entry) => entry === 'tslib@2.8.1'
    );
    assert.ok(tslib, 'prepared tslib is missing');
    const result = exec(
      process.execPath,
      [
        require.resolve('jest/bin/jest'),
        '--config',
        './test/jest-integration.json',
        '--testRegex',
        '.*\\.spec\\.ts$',
        '--runTestsByPath',
        ...floors.keys(),
        '--maxWorkers=3',
        '--colors=false',
        '--json',
        '--outputFile',
        output,
      ],
      {
        cwd: join(root, 'backend'),
        timeout: 600000,
        env: {
          ...env,
          NODE_PATH: join(root, 'node_modules/.pnpm', tslib, 'node_modules'),
          BFF_SESSION_TEST_DATABASE_URL: `postgresql://proof:bff-synthetic-only@127.0.0.1:${port}/brightpath_bff_session_test`,
          MIGRATIONS_DIR: join(root, 'supabase/migrations'),
          BFF_AUTH_EFFECTS_MUTATION: mutation,
        },
      }
    );
    console.log(result.stdout);
    console.log(result.stderr);
    console.log(`JEST_EXIT=${result.status} mutation=${mutation || 'none'}`);
    const report = JSON.parse(readFileSync(output, 'utf8'));
    for (const suite of report.testResults) {
      const passed = suite.assertionResults.filter((test) => test.status === 'passed').length;
      console.log(
        `SUITE_RESULT ${suite.name.slice(root.length + 1)} ${passed}/${suite.assertionResults.length} passed`
      );
    }
    const total = validateReport(report, result.status);
    console.log(
      `PASS: PG-auth-effects ${total}/${total} tests; 0 skipped; exit 0; mutation=${mutation || 'none'}`
    );
  } catch (error) {
    failure = error;
  } finally {
    if (id) {
      try {
        assert.equal(
          checked('docker', [
            'inspect',
            id,
            '--format',
            '{{index .Config.Labels "com.brightpath.job"}}',
          ]),
          token
        );
        checked('docker', ['rm', '--force', id]);
        assert.notEqual(
          exec('docker', ['inspect', id]).status,
          0,
          'owned container survived cleanup'
        );
        console.log('CLEANUP: owned PostgreSQL container removed and absence verified; exit 0');
      } catch (error) {
        failure = error;
      }
    }
    if (readdirSync(runDir).includes('jest.json')) unlinkSync(output);
    rmdirSync(runDir);
  }
  if (failure) throw failure;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main();
  } catch (error) {
    console.error(`FAIL: PG-auth-effects: ${error.message}`);
    process.exitCode = 1;
  }
}
