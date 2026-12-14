const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { test } = require('node:test');

const preload = path.join(__dirname, 'support', 'future-clock.cjs');

test('SEC-019: the ambient clock is beyond all historical fixture expiries', () => {
  const result = spawnSync(
    process.execPath,
    [
      '--require',
      preload,
      '-e',
      `
    const assert = require('node:assert/strict');
    assert.equal(Date.now(), Date.parse('2040-06-15T12:00:00.000Z'));
    assert.equal(new Date().toISOString(), '2040-06-15T12:00:00.000Z');
    assert.equal(Date(), new Date().toString());
    assert.equal(new Date('2026-01-01').toISOString(), '2026-01-01T00:00:00.000Z');
    assert.equal(new Date(0).getTime(), 0);
    assert.equal(Date.UTC(2026, 0, 1), Date.parse('2026-01-01'));
    assert.ok(new Date() instanceof Date);
    class SchoolDate extends Date {}
    assert.ok(new SchoolDate() instanceof SchoolDate);
    assert.equal(new SchoolDate().toISOString(), '2040-06-15T12:00:00.000Z');
    setTimeout(() => console.log('SEC-019 preload: future Date and real timers verified'), 1);
  `,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /future Date and real timers verified/);
});

test('SEC-019: all eight repaired suites survive the independent 2040 clock', () => {
  const suites = [
    'src/attendance/dto/create-attendance-record.dto.spec.ts',
    'src/attendance/dto/bulk-mark-attendance.dto.spec.ts',
    'src/integrations/integrations-country-config.controller.spec.ts',
    'src/sync/sync-upsert.service.spec.ts',
    'src/admissions/admissions-offer.controller.response-shape.spec.ts',
    'src/communication/sms/FR-017.sms-provider-decision-gate.spec.ts',
    'src/finance/FR-014.provider-evidence-loss-gate.spec.ts',
    'src/finance/FR-016.payment-provider-decision-gate.spec.ts',
  ];
  const result = spawnSync(
    process.execPath,
    [
      require.resolve('jest/bin/jest'),
      '--maxWorkers=3',
      '--setupFilesAfterEnv',
      preload,
      '--runTestsByPath',
      ...suites,
    ],
    {
      cwd: path.join(__dirname, '..'),
      encoding: 'utf8',
      timeout: 240_000,
      maxBuffer: 8 * 1024 * 1024,
    },
  );
  process.stdout.write(result.stdout);
  process.stderr.write(result.stderr);
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, 'the future-clock suite run must pass');
  assert.match(result.stderr, /Test Suites: 8 passed, 8 total/);
  assert.equal(
    result.stdout.split('SEC-019 ambient clock: 2040-06-15T12:00:00.000Z')
      .length - 1,
    suites.length,
    'each test realm must start beyond the historical failure dates',
  );
});
