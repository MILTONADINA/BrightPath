import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// INV-SEC-067: a HIGH advisory that the production pnpm audit does not report
// (it was raised by another scanner) is held by a lockfile version floor, so a
// downgrade or a new transitive path back to the vulnerable release fails here.
const FLOORS = [
  // SEC-080: mysql2 SQL injection (SNYK-JS-MYSQL2-23188839), fixed in 3.25.0.
  { finding: 'SEC-080', name: 'mysql2', min: '3.25.0' },
  // SEC-081: domutils complexity and unbounded allocation
  // (SNYK-JS-DOMUTILS-23745867, -23745872), fixed in 4.1.0. Absent is fine.
  { finding: 'SEC-081', name: 'domutils', min: '4.1.0' },
];

const root = fileURLToPath(new URL('../', import.meta.url));

/** Every `name@version` package key in a pnpm lockfile's packages/snapshots. */
export function lockfileVersions(text) {
  const found = new Map();
  const key = /^ {2}'?\/?((?:@[^/\s@]+\/)?[^@\s/'(]+)@(\d[^:('\s]*)/gm;
  for (const [, name, version] of text.matchAll(key)) {
    if (!found.has(name)) found.set(name, new Set());
    found.get(name).add(version);
  }
  return found;
}

function compare(a, b) {
  const [ca, pa = ''] = a.split('-', 2);
  const [cb, pb = ''] = b.split('-', 2);
  const na = ca.split('.').map(Number);
  const nb = cb.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if ((na[i] ?? 0) !== (nb[i] ?? 0)) return (na[i] ?? 0) - (nb[i] ?? 0);
  }
  // A prerelease of the fixed version is still below the fixed release.
  if (pa && !pb) return -1;
  if (!pa && pb) return 1;
  return 0;
}

export function floorViolations(text, floors = FLOORS) {
  const versions = lockfileVersions(text);
  const violations = [];
  for (const floor of floors) {
    for (const version of versions.get(floor.name) ?? []) {
      if (compare(version, floor.min) < 0)
        violations.push(`${floor.finding} ${floor.name}@${version} < ${floor.min}`);
    }
  }
  return violations;
}

test('INV-SEC-067 SEC-080/SEC-081 the committed lockfile holds every advisory floor', () => {
  const text = readFileSync(`${root}pnpm-lock.yaml`, 'utf8');
  const versions = lockfileVersions(text);
  // A parser that read nothing must not pass as clean.
  assert.ok(versions.size > 500, `lockfile parse found only ${versions.size} packages`);
  assert.ok(versions.has('mysql2'), 'mysql2 must be resolved (prisma depends on it)');
  assert.deepEqual(floorViolations(text), []);
});

test('INV-SEC-067 SEC-080/SEC-081 a vulnerable release in packages or snapshots fails the floor', () => {
  const hostile = [
    'packages:',
    '',
    '  mysql2@3.24.4:',
    "  '/domutils@3.2.2':",
    '  safe@1.0.0:',
    'snapshots:',
    '',
    '  mysql2@3.23.1(@types/node@25.9.9):',
    '  domutils@4.1.0-rc.1:',
  ].join('\n');
  assert.deepEqual(floorViolations(hostile).sort(), [
    'SEC-080 mysql2@3.23.1 < 3.25.0',
    'SEC-080 mysql2@3.24.4 < 3.25.0',
    'SEC-081 domutils@3.2.2 < 4.1.0',
    'SEC-081 domutils@4.1.0-rc.1 < 4.1.0',
  ]);
});

test('INV-SEC-067 SEC-080/SEC-081 fixed releases and an absent package pass the floor', () => {
  const fixed = [
    'packages:',
    '',
    '  mysql2@3.25.0:',
    '  mysql2@3.26.1(@types/node@25.9.9):',
    '  domutils@4.1.0:',
    '  domutils@10.0.0:',
  ].join('\n');
  assert.deepEqual(floorViolations(fixed), []);
  assert.deepEqual(floorViolations('packages:\n\n  mysql2@3.25.0:\n'), []);
});
