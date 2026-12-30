const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { test } = require('node:test');

// Discovery is a separately selftested structural census. This proof executes
// the returned product suites; it never asserts on production source text.
const census = path.join(
  __dirname,
  '..',
  'scripts',
  'sec019-fixed-date-candidates.cjs',
);

test('SEC-019: the structural candidate census retains positive and negative canaries', () => {
  const result = spawnSync(process.execPath, [census, '--selftest'], {
    encoding: 'utf8',
  });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stdout,
    /PASS: SEC-019 candidate census selftest \(9 cases\)/,
  );
});

test('SEC-019: fixed-expiry candidate sweep survives the independent 2040 clock', () => {
  const discovery = spawnSync(process.execPath, [census], { encoding: 'utf8' });
  assert.equal(discovery.error, undefined);
  assert.equal(discovery.status, 0, discovery.stderr);
  const suites = JSON.parse(discovery.stdout);
  assert.ok(Array.isArray(suites), 'the census must return suite identities');
  assert.ok(suites.length > 0, 'the fixed-date sweep must not be empty');
  for (const file of suites)
    console.log(
      `SEC-019 sweep candidate: ${path.relative(path.join(__dirname, '..'), file)}`,
    );
  const result = spawnSync(
    process.execPath,
    [
      require.resolve('jest/bin/jest'),
      '--maxWorkers=3',
      '--setupFilesAfterEnv',
      path.join(__dirname, 'support', 'future-clock.cjs'),
      '--runTestsByPath',
      ...suites,
    ],
    {
      cwd: path.join(__dirname, '..'),
      encoding: 'utf8',
      timeout: 480_000,
      maxBuffer: 32 * 1024 * 1024,
    },
  );
  process.stdout.write(result.stdout);
  process.stderr.write(result.stderr);
  assert.equal(result.error, undefined);
  assert.equal(
    result.status,
    0,
    'fixed-expiry candidates must survive the future clock',
  );
  assert.match(
    result.stderr,
    new RegExp(`Test Suites: ${suites.length} passed, ${suites.length} total`),
  );
  assert.equal(
    result.stdout.split('SEC-019 ambient clock: 2040-06-15T12:00:00.000Z')
      .length - 1,
    suites.length,
    'every selected suite must execute under the independent future clock',
  );
  console.log(`SEC-019 fixed-expiry sweep: ${suites.length} suites passed`);
});
