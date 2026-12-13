const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

// Candidate discovery is deliberately broader than confirmed clock dependence:
// mocked projections and explicitly injected clocks also contain fixed dates.
function candidates(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) return candidates(file);
    if (
      !entry.name.endsWith('.spec.ts') ||
      entry.name.endsWith('.integration.spec.ts')
    )
      return [];
    const source = readFileSync(file, 'utf8');
    return /fixed-clock\.spec-helper|(expires_at|valid_to|expiry|expiresAt):.*['"]202[0-9]/.test(
      source,
    )
      ? [file]
      : [];
  });
}

test('SEC-019: fixed-expiry candidate sweep survives the independent 2040 clock', () => {
  const suites = candidates(path.join(__dirname, '..', 'src')).sort();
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
  console.log(`SEC-019 fixed-expiry sweep: ${suites.length} suites passed`);
});
