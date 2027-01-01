// Feature 80 FR-010 (INV-SEC-066, gate [76]): client builds with server-secret
// canaries leak no canary, and an empty or missing scan target never passes.
// Run: node --test scripts/feature-80-fr-010-secret-canary.test.mjs
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  chunkSamples,
  CLIENT_SURFACES,
  collectTargets,
  encodings,
  makeCanaries,
  MIN_CANARY_LENGTH,
  scanSamples,
  SECRET_NAME_SOURCES,
  secretNamesIn,
  serverSecretNames,
} from './secret-canary-scan.mjs';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'secret-canary-scan.mjs');
const CANARY = 'bpcanary0123456789abcdef01234567';

test('FR-010 every encoding of a canary is searched', () => {
  const forms = encodings(CANARY);
  assert.equal(forms[0], CANARY);
  assert.ok(forms.includes(Buffer.from(CANARY).toString('hex')));
  assert.ok(forms.includes(encodeURIComponent(CANARY)));
  assert.ok(forms.includes(Buffer.from(CANARY).toString('base64').replace(/=+$/, '')));
});

test('FR-010 a hex- or URL-encoded canary in an artifact or log is a leak', () => {
  const hex = Buffer.from(CANARY).toString('hex');
  assert.equal(scanSamples([{ source: 'app.js', content: `k="${hex}"` }], [CANARY]).pass, false);
  const r = scanSamples([{ source: 'build.log', content: `env ${encodeURIComponent(CANARY)}` }], [CANARY]);
  assert.deepEqual(r.leaks, [{ source: 'build.log', canary_index: 0 }]);
  assert.equal(scanSamples([{ source: 'app.js', content: 'clean' }], [CANARY]).pass, true);
});

test('FR-010 no samples, no canaries or a short canary fail instead of passing', () => {
  assert.equal(scanSamples([], [CANARY]).pass, false);
  assert.equal(scanSamples([{ source: 'a', content: 'x' }], []).pass, false);
  assert.equal(scanSamples([{ source: 'a', content: 'x' }], [CANARY, 'short']).pass, false);
});

test('FR-010 server-secret names exclude public-prefixed and publishable names', () => {
  const names = secretNamesIn(
    [
      'STRIPE_SECRET_KEY=',
      'export DATABASE_URL=',
      'MPESA_PASSKEY=',
      'SUPABASE_SERVICE_ROLE_KEY=',
      'VITE_STORAGE_ENCRYPTION_KEY=',
      'STRIPE_PUBLISHABLE_KEY=',
      'SUPABASE_ANON_KEY=',
      'PORT=',
    ].join('\n'),
  );
  assert.deepEqual([...names].sort(), ['DATABASE_URL', 'MPESA_PASSKEY', 'STRIPE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY']);
});

test('FR-010 a removed secret-name source is reported', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'bp80-fr010-'));
  writeFileSync(path.join(root, 'a.example'), 'JWT_SECRET=\n');
  const r = serverSecretNames(root, ['a.example', 'gone.example']);
  assert.deepEqual(r.names, ['JWT_SECRET']);
  assert.deepEqual(r.missing, ['gone.example']);
});

test('FR-010 canaries are distinct per name and long enough', () => {
  let n = 0;
  const env = makeCanaries(['A_SECRET', 'B_TOKEN'], (bytes) => String(++n).padStart(bytes * 2, '0'));
  assert.deepEqual(Object.keys(env), ['A_SECRET', 'B_TOKEN']);
  assert.notEqual(env.A_SECRET, env.B_TOKEN);
  const real = makeCanaries(['A_SECRET']);
  assert.ok(real.A_SECRET.length >= MIN_CANARY_LENGTH);
  assert.match(real.A_SECRET, /^bpcanary[0-9a-f]{24}$/);
});

test('FR-010 a missing or empty build target fails its floor', () => {
  const base = mkdtempSync(path.join(tmpdir(), 'bp80-fr010-t-'));
  const empty = path.join(base, 'dist');
  mkdirSync(empty);
  const log = path.join(base, 'build.log');
  writeFileSync(log, 'built\n');
  const r = collectTargets([empty, log, path.join(base, 'gone')]);
  assert.deepEqual(r.underscanned, [`${empty}: 0 files (floor 1)`, `${path.join(base, 'gone')}: missing`]);
  assert.equal(r.samples.length, 1);
});

test('FR-010 portal and marketing are both built; each artifact has a positive floor', () => {
  assert.deepEqual(Object.keys(CLIENT_SURFACES).sort(), ['marketing', 'portal']);
  for (const s of Object.values(CLIENT_SURFACES)) assert.ok(s.min >= 1);
  assert.equal(CLIENT_SURFACES.portal.artifact('/out'), path.join('/out', 'portal'));
});

test('FR-010 the file-scan CLI fails when given no target', () => {
  const base = mkdtempSync(path.join(tmpdir(), 'bp80-fr010-c-'));
  const canaries = path.join(base, 'canaries');
  writeFileSync(canaries, `${CANARY}\n`);
  const r = spawnSync(process.execPath, [SCRIPT, '--canaries', canaries], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.doesNotMatch(r.stdout, /PASS/);
});

test('FR-010 a large file is scanned in overlapping chunks; a canary on a seam is still found', () => {
  const body = `${'x'.repeat(95)}${CANARY}${'y'.repeat(100)}`;
  const read = (start, length) => body.slice(start, start + length);
  const samples = chunkSamples('big.js', body.length, read, 100, 64);
  assert.ok(samples.length > 1);
  assert.ok(samples.every((s) => s.content.length <= 100));
  assert.equal(samples.at(-1).content.endsWith('y'), true);
  assert.equal(scanSamples(samples, [CANARY]).pass, false);
  assert.deepEqual(chunkSamples('small.js', 3, () => 'abc'), [{ source: 'small.js', content: 'abc' }]);
});

// INV-SEC-066 says "the committed env examples", not a chosen few of them.
const ENV_EXAMPLE = /(^|\/)(\.env(\.[\w-]+)*\.example|[\w-]+\.env\.example)$/;
const REPO = path.resolve(path.dirname(SCRIPT), '..');

test('INV-SEC-066 every committed env example is a secret-name source', () => {
  const listed = spawnSync('git', ['ls-files', '-z'], { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  assert.equal(listed.status, 0);
  const committed = listed.stdout.split('\0').filter((f) => ENV_EXAMPLE.test(f));
  assert.ok(committed.length >= 3);
  assert.deepEqual([...SECRET_NAME_SOURCES].sort(), committed.sort());
});

test('INV-SEC-066 a name an env example carries only in a comment is still canaried', () => {
  const names = secretNamesIn('# BFF_SESSION_KEYS=\n#   STRIPE_SECRET_KEY=sk\n# Set the KEY= below\n');
  assert.deepEqual([...names].sort(), ['BFF_SESSION_KEYS', 'STRIPE_SECRET_KEY']);
});

test('INV-SEC-066 names the key custody rule calls secret are canaried', () => {
  const names = secretNamesIn(
    'SMTP_PASS=\nSENTRY_DSN=\nAWS_ACCESS_KEY_ID=\nSTRIPE_PUBLISHABLE_KEY=\nANON_KEY=\nSMTP_PORT=\n',
  );
  assert.deepEqual([...names].sort(), ['AWS_ACCESS_KEY_ID', 'SENTRY_DSN', 'SMTP_PASS']);
});

test('INV-SEC-066 the committed examples yield canaries for backend and self-host secrets', () => {
  const { names, missing } = serverSecretNames();
  assert.deepEqual(missing, []);
  for (const name of ['ENCRYPTION_KEY', 'CRON_SECRET', 'BFF_SESSION_KEYS', 'SMTP_PASS', 'AWS_SECRET_ACCESS_KEY'])
    assert.ok(names.includes(name), name);
});

test('INV-SEC-066 the names come from examples only: nine sources, no real env file, no value', () => {
  assert.equal(SECRET_NAME_SOURCES.length, 9);
  for (const rel of SECRET_NAME_SOURCES) assert.match(rel, /\.example$/, rel);
  const root = mkdtempSync(path.join(tmpdir(), 'canary-names-'));
  writeFileSync(path.join(root, '.env'), 'ONLY_IN_THE_REAL_FILE_SECRET=x\n');
  writeFileSync(path.join(root, 'a.env.example'), 'CRON_SECRET=synthetic-not-a-value\n');
  const { names } = serverSecretNames(root, ['a.env.example']);
  assert.deepEqual(names, ['CRON_SECRET']);
});
