// INV-VERIFY-170 / INV-VERIFY-024: structural candidate discovery, not a
// behavioural proof. The Node sweep executes every returned suite under 2040.
const assert = require('node:assert/strict');
const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');

function isCandidate(name, source) {
  return (
    name.endsWith('.spec.ts') &&
    !name.endsWith('.integration.spec.ts') &&
    /fixed-clock\.spec-helper|(expires_at|valid_to|expiry|expiresAt):.*['"]202[0-9]/.test(
      source,
    )
  );
}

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
    return isCandidate(entry.name, readFileSync(file, 'utf8')) ? [file] : [];
  });
}

function selftest() {
  const cases = [
    [
      'pinned.spec.ts',
      "import { pinClock } from './fixed-clock.spec-helper'",
      true,
    ],
    ...['expires_at', 'valid_to', 'expiry', 'expiresAt'].map((field) => [
      'expiry.spec.ts',
      `${field}: '2026-01-01'`,
      true,
    ]),
    ['relative.spec.ts', 'expires_at: new Date(Date.now() + 1000)', false],
    ['other.spec.ts', "created_at: '2026-01-01'", false],
    ['helper.spec-helper.ts', "expires_at: '2026-01-01'", false],
    ['db.integration.spec.ts', "expires_at: '2026-01-01'", false],
  ];
  for (const [name, source, expected] of cases)
    assert.equal(isCandidate(name, source), expected, `${name}: ${source}`);
  console.log(
    `PASS: SEC-019 candidate census selftest (${cases.length} cases)`,
  );
}

if (process.argv[2] === '--selftest') {
  selftest();
} else {
  const suites = candidates(path.join(__dirname, '..', 'src')).sort();
  assert.ok(suites.length > 0, 'the fixed-date sweep must not be empty');
  process.stdout.write(`${JSON.stringify(suites)}\n`);
}
