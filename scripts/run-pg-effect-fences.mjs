#!/usr/bin/env node
/**
 * G2.6/G3.3 / INV-CONC-001: independent PostgreSQL connections, no doubles.
 * Own only a unique bp-job-* PostgreSQL 17 container, bound to loopback.
 * Replay the repository bootstrap and every migration; never use shared PG.
 * The result floor rejects omissions/skips, including no-database admission.
 * This is a component proof, not a canonical receipt or release approval.
 */
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout } from 'node:timers/promises';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const image = 'postgres:17-alpine';
const ledgerRegression = process.argv[2] === '--ledger-regression';
const testFile = ledgerRegression
  ? 'src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts'
  : 'src/tenancy-lifecycle/pg-effect-fence.postgres.integration.spec.ts';
const fixtureFile = 'src/tenancy-lifecycle/testing/pg-effect-fence.fixture.ts';
const resultPath = resolve(
  root,
  ledgerRegression
    ? 'backend/test-results/pg-fences-sec038-ledger-jest.json'
    : 'backend/test-results/pg-fences-sec038-jest.json'
);
const floor = 12;
// Existing G4.4 runner floor, unchanged from run-r124-finance-postgres-regression.sh.
const ledgerFloor = 8;
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const safeEnv = Object.fromEntries(
  ['PATH', 'HOME', 'TMPDIR', 'DOCKER_HOST', 'DOCKER_CONTEXT', 'DOCKER_CONFIG']
    .filter((key) => process.env[key] !== undefined)
    .map((key) => [key, process.env[key]])
);

function command(binary, args, options = {}) {
  const result = spawnSync(binary, args, {
    cwd: root,
    env: safeEnv,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: 300_000,
    ...options,
  });
  if (result.error) throw result.error;
  return result;
}

function required(binary, args, options = {}) {
  const result = command(binary, args, options);
  if (result.status !== 0)
    throw new Error(
      `${binary} ${args.join(' ')} exited ${result.status}\n${result.stderr}${result.stdout}`
    );
  return result.stdout.trim();
}

function completeResult(status, report, requiredFloor = floor) {
  const cases = report.testResults?.flatMap((suite) => suite.assertionResults) ?? [];
  return (
    status === 0 &&
    report.numTotalTests >= requiredFloor &&
    report.numPassedTests === report.numTotalTests &&
    report.numFailedTests === 0 &&
    report.numPendingTests === 0 &&
    report.numTodoTests === 0 &&
    cases.length === report.numTotalTests &&
    cases.every((test) => test.status === 'passed')
  );
}

if (process.argv[2] === '--selftest') {
  const report = {
    numTotalTests: floor,
    numPassedTests: floor,
    numFailedTests: 0,
    numPendingTests: 0,
    numTodoTests: 0,
    testResults: [
      { assertionResults: Array.from({ length: floor }, () => ({ status: 'passed' })) },
    ],
  };
  assert.equal(completeResult(0, report), true);
  assert.equal(completeResult(1, report), false);
  assert.equal(
    completeResult(0, {
      ...report,
      numTotalTests: floor - 1,
      numPassedTests: floor - 1,
      testResults: [
        {
          assertionResults: Array.from({ length: floor - 1 }, () => ({ status: 'passed' })),
        },
      ],
    }),
    false
  );
  assert.equal(
    completeResult(0, { ...report, numPassedTests: floor - 1, numPendingTests: 1 }),
    false
  );
  assert.equal(completeResult(0, { ...report, numTodoTests: 1 }), false);
  assert.equal(completeResult(0, { ...report, numFailedTests: 1 }), false);
  assert.equal(completeResult(0, { ...report, testResults: [] }), false);
  const ledgerReport = {
    ...report,
    numTotalTests: ledgerFloor,
    numPassedTests: ledgerFloor,
    testResults: [
      { assertionResults: Array.from({ length: ledgerFloor }, () => ({ status: 'passed' })) },
    ],
  };
  assert.equal(completeResult(0, ledgerReport, ledgerFloor), true);
  assert.equal(completeResult(0, ledgerReport), false);
  assert.equal(
    completeResult(0, { ...ledgerReport, numTotalTests: ledgerFloor - 1 }, ledgerFloor),
    false
  );
  assert.equal(
    completeResult(0, { ...report, testResults: [{ assertionResults: [{ status: 'pending' }] }] }),
    false
  );
  console.log(
    'PG_FENCES_SELFTEST PASS: complete results admitted; nonzero, short, skipped, todo, failed and missing cases refused; exit=0'
  );
} else {
  assert.ok(
    process.argv.length === 2 || (ledgerRegression && process.argv.length === 3),
    'Only --selftest, --ledger-regression or the owned database run is supported'
  );
  const suffix = randomUUID().replaceAll('-', '');
  const name = `bp-job-pg-fences-${suffix}`;
  const database = ledgerRegression
    ? `brightpath_r124_lock_pg_fences_${suffix}`
    : `bp_job_pg_fences_${suffix}`;
  const owner = 'brightpath.pg-fences.owner';
  let container;
  try {
    console.log(`PG_FENCES_SOURCE ${required('git', ['rev-parse', 'HEAD'])}`);
    console.log(
      `PG_FENCES_DOCKER ${required('docker', ['info', '--format', '{{.ServerVersion}}'])}`
    );
    required('docker', ['image', 'inspect', image]);
    console.log(
      `PG_FENCES_IMAGE ${required('docker', ['image', 'inspect', image, '--format', '{{.Id}}'])}`
    );
    for (const path of [testFile, fixtureFile])
      console.log(
        `PG_FENCES_INPUT backend/${path} sha256=${sha256(readFileSync(resolve(root, 'backend', path)))}`
      );
    for (const path of [
      'src/finance-adjustments/finance-settlements.service.ts',
      'src/finance-adjustments/finance-adjustments-admission.guard.ts',
      'src/finance-adjustments/finance-effect-fence-helper.ts',
    ])
      console.log(
        `PG_FENCES_INPUT backend/${path} sha256=${sha256(readFileSync(resolve(root, 'backend', path)))}`
      );
    container = required('docker', [
      'run',
      '--detach',
      '--name',
      name,
      '--label',
      `${owner}=${suffix}`,
      '--publish',
      '127.0.0.1::5432',
      '--env',
      'POSTGRES_USER=bp_fences',
      '--env',
      'POSTGRES_PASSWORD=synthetic-fences-only',
      '--env',
      `POSTGRES_DB=${database}`,
      image,
    ]);
    assert.match(container, /^[a-f0-9]{64}$/);
    console.log(`PG_FENCES_OWNED_CONTAINER name=${name} id=${container}`);
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const check = command('docker', [
        'exec',
        container,
        'pg_isready',
        '-U',
        'bp_fences',
        '-d',
        database,
      ]);
      if (check.status === 0) {
        ready = true;
        break;
      }
      await setTimeout(500);
    }
    assert.equal(ready, true, 'Owned PostgreSQL did not become ready');
    const binding = required('docker', ['port', container, '5432/tcp']);
    assert.match(binding, /^127\.0\.0\.1:\d+$/);
    const port = binding.split(':')[1];
    const migrationDir = resolve(root, 'supabase/migrations');
    const migrations = readdirSync(migrationDir)
      .filter((path) => path.endsWith('.sql'))
      .sort();
    assert.ok(migrations.length >= 200, 'Whole-chain migration corpus is unexpectedly small');
    const bootstrapPath = resolve(
      migrationDir,
      'tests/fixtures/r124_finance_postgres_writer_bootstrap.sql'
    );
    const ddl = [
      readFileSync(bootstrapPath, 'utf8'),
      ...migrations.map(
        (file) =>
          `\n\\echo PG_FENCES_MIGRATION ${file}\n${readFileSync(resolve(migrationDir, file), 'utf8')}`
      ),
    ].join('\n');
    required(
      'docker',
      [
        'exec',
        '-i',
        '--env',
        'PGOPTIONS=-c client_min_messages=warning',
        container,
        'psql',
        '-X',
        '-q',
        '-v',
        'ON_ERROR_STOP=1',
        '-U',
        'bp_fences',
        '-d',
        database,
      ],
      { input: ddl }
    );
    console.log(
      `PG_FENCES_SCHEMA migrations=${migrations.length} bootstrap=r124_finance_postgres_writer_bootstrap.sql chain_sha256=${sha256(ddl)} replay_exit=0`
    );
    const url = `postgresql://bp_fences:synthetic-fences-only@127.0.0.1:${port}/${database}`;
    const tslib = readdirSync(resolve(root, 'node_modules/.pnpm')).find(
      (path) => path === 'tslib@2.8.1'
    );
    assert.ok(tslib, 'Prepared tslib@2.8.1 is required; do not reinstall');
    mkdirSync(dirname(resultPath), { recursive: true });
    const result = command(
      resolve(root, 'backend/node_modules/.bin/jest'),
      [
        '--config',
        './test/jest-integration.json',
        '--runTestsByPath',
        testFile,
        '--maxWorkers=3',
        '--colors=false',
        '--json',
        `--outputFile=${resultPath}`,
      ],
      {
        cwd: resolve(root, 'backend'),
        timeout: 600_000,
        env: {
          ...safeEnv,
          NODE_ENV: 'test',
          NODE_OPTIONS: '--max-old-space-size=8192',
          NODE_PATH: resolve(root, 'node_modules/.pnpm', tslib, 'node_modules'),
          BP_PG_FENCES_URL: url,
          ...(ledgerRegression ? { R124_WRITER_POSTGRES_URL: url } : {}),
          DATABASE_URL: url,
          PG_POOL_MAX: '1',
          PG_POOL_IDLE_TIMEOUT_MS: '1000',
        },
      }
    );
    process.stdout.write(result.stdout);
    process.stderr.write(result.stderr);
    const report = JSON.parse(readFileSync(resultPath, 'utf8'));
    writeFileSync(resultPath, `${JSON.stringify(report, null, 2)}\n`);
    console.log(
      `${ledgerRegression ? 'PG_FENCES_LEDGER_RESULT' : 'PG_FENCES_RESULT'} exit=${result.status} passed=${report.numPassedTests} failed=${report.numFailedTests} total=${report.numTotalTests} skipped=${report.numPendingTests} todo=${report.numTodoTests}`
    );
    if (!completeResult(result.status, report, ledgerRegression ? ledgerFloor : floor))
      process.exitCode = 1;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  } finally {
    if (container) {
      try {
        const label = required('docker', [
          'inspect',
          '--format',
          `{{index .Config.Labels "${owner}"}}`,
          container,
        ]);
        assert.equal(label, suffix, 'Refuse cleanup of a container not owned by this invocation');
        required('docker', ['rm', '--force', container]);
        const gone = command('docker', ['inspect', container]);
        assert.equal(gone.status, 1, 'Owned container still exists after cleanup');
        console.log(`PG_FENCES_CLEANUP name=${name} removed=true exit=0`);
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error));
        process.exitCode = 1;
      }
    }
  }
}
