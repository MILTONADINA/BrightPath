// Feature 80 FR-007 (INV-SEC-065, gate [75]): a secret-shaped variable never
// carries a public build prefix, and a removed or underscanned target fails.
// Run: node --test scripts/feature-80-fr-007-public-secret-prefix.test.mjs
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  ALLOWLIST,
  collectRoots,
  looksSecret,
  MIN_FILES_PER_ROOT,
  SCAN_DIRS,
  scan,
  violations,
} from './check-public-secret-prefix.mjs';

const MIN = { '.github/workflows': 1, 'apps/portal/src': 1, 'apps/marketing/src': 1 };
const FILES = ['.env.example'];

function fixture({ skipRoot, skipFile, emptyRoot, body = 'VITE_API_URL=x\n' } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'bp80-fr007-'));
  for (const dir of Object.keys(MIN)) {
    if (dir === skipRoot) continue;
    mkdirSync(path.join(root, dir), { recursive: true });
    if (dir !== emptyRoot) writeFileSync(path.join(root, dir, 'a.ts'), `const x = import.meta.env.${body.split('=')[0]};\n`);
  }
  if (skipFile !== '.env.example') writeFileSync(path.join(root, '.env.example'), body);
  return root;
}

test('FR-007 a secret-shaped public-prefixed name fails; publishable keys and plain config pass', () => {
  assert.deepEqual(
    violations(['VITE_STORAGE_ENCRYPTION_KEY', 'NEXT_PUBLIC_SIGNING_SECRET', 'VITE_SUPABASE_ANON_KEY', 'VITE_API_URL']),
    ['NEXT_PUBLIC_SIGNING_SECRET', 'VITE_STORAGE_ENCRYPTION_KEY'],
  );
  for (const name of ALLOWLIST) assert.deepEqual(violations([name]), []);
});

test('FR-007 looksSecret recognises secret words and non-public _KEY names only', () => {
  assert.equal(looksSecret('EXPO_PUBLIC_API_TOKEN'), true);
  assert.equal(looksSecret('VITE_ADMIN_PASSWORD'), true);
  assert.equal(looksSecret('VITE_MAPS_KEY'), true);
  assert.equal(looksSecret('VITE_SUPABASE_PUBLISHABLE_KEY'), false);
  assert.equal(looksSecret('VITE_SENTRY_DSN'), false);
});

test('FR-007 every declared scan root carries its own positive floor', () => {
  assert.deepEqual(SCAN_DIRS, Object.keys(MIN_FILES_PER_ROOT));
  for (const dir of SCAN_DIRS) assert.ok(MIN_FILES_PER_ROOT[dir] >= 1, dir);
  assert.ok(!SCAN_DIRS.includes('apps/marketing/app'), 'a root that does not exist would fail every run');
});

test('FR-007 a complete fixture scans every root with no underscanned target', () => {
  const r = collectRoots(fixture(), MIN, FILES);
  assert.deepEqual(r.underscanned, []);
  assert.equal(r.files.length, 4);
});

test('FR-007 a removed root is reported, never treated as an empty clean root', () => {
  const r = collectRoots(fixture({ skipRoot: 'apps/marketing/src' }), MIN, FILES);
  assert.deepEqual(r.underscanned, ['apps/marketing/src: missing']);
});

test('FR-007 a root below its floor and a missing example file both fail', () => {
  const under = collectRoots(fixture({ emptyRoot: 'apps/portal/src' }), MIN, FILES);
  assert.deepEqual(under.underscanned, ['apps/portal/src: 0 files (floor 1)']);
  const noExample = collectRoots(fixture({ skipFile: '.env.example' }), MIN, FILES);
  assert.deepEqual(noExample.underscanned, ['.env.example: missing']);
});

test('FR-007 scan reports the offending name with the files that carry it', () => {
  const root = fixture({ body: 'NEXT_PUBLIC_SIGNING_SECRET=x\n' });
  const r = scan(root, { minFiles: MIN, scanFiles: FILES });
  assert.deepEqual(r.bad, ['NEXT_PUBLIC_SIGNING_SECRET']);
  assert.ok([...r.where.get('NEXT_PUBLIC_SIGNING_SECRET')].includes('.env.example'));
});
