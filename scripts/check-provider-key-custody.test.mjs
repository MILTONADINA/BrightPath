// Feature 80 FR-024: keys consumed outside backend/ are in the custody record.
// Run: node --test scripts/check-provider-key-custody.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  custodyGaps,
  isSecretShaped,
  namesIn,
  NOT_A_SECRET,
  readScope,
  recordedNames,
  RECORD as RECORD_PATH,
  SCOPES,
  SECRET_WORDS,
} from './check-provider-key-custody.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const RECORD = read('docs/security/PROVIDER_KEY_CUSTODY_INVENTORY.md');
const CLEAN = { unrecorded: [], stale: [], missingSections: [], underscanned: [] };

const file = (rel, text) => ({ path: rel, text });
/** One seeded scope with a one-file population floor. */
const gaps = (files, record, notSecret = {}) =>
  custodyGaps({ edge: files }, record, { edge: { sections: ['Edge functions'], floor: 1 } }, notSecret);
const record = (names) => `## Edge functions (x)\n\n${names}\n\n## Other\n\n\`ELSEWHERE_API_KEY\`\n`;
const reads = (name) => [file('supabase/functions/a/index.ts', `Deno.env.get("${name}");`)];

test('FR-024 reads the Edge access shapes and ignores comments', () => {
  const code = [
    'Deno.env.get("A_KEY"); getEnv(\'B_KEY\'); const m = { secret: `C_KEY` };',
    'const d = env.D_KEY;',
    '// Deno.env.get("COMMENT_KEY")',
    ' * env.BLOCK_KEY',
  ].join('\n');
  assert.deepEqual(namesIn(file('supabase/functions/a/index.ts', code)).sort(), ['A_KEY', 'B_KEY', 'C_KEY', 'D_KEY']);
});

test('FR-024 reads workflow secrets, template declarations, compose and shell expansions, and config env()', () => {
  assert.deepEqual(
    namesIn(file('.github/workflows/a.yml', "a: ${{ secrets.A_TOKEN }} ${{ secrets['B_TOKEN'] }}\nsecrets: inherit")),
    ['A_TOKEN', 'B_TOKEN'],
  );
  assert.deepEqual(namesIn(file('deploy/selfhost/.env.example', 'A_KEY=x\n# B_KEY=\n')), ['A_KEY', 'B_KEY']);
  assert.deepEqual(namesIn(file('deploy/selfhost/docker-compose.yml', 'x: ${C_KEY:-} $${D}')), ['C_KEY']);
  assert.deepEqual(namesIn(file('deploy/selfhost/a.sh', '# ${NOTE_KEY}\necho "${E_KEY:?}"')), ['E_KEY']);
  assert.deepEqual(namesIn(file('supabase/config.toml', 'a = "env(F_KEY)"\n# b = "env(G_KEY)"')), ['F_KEY']);
  // The unbraced form is an expansion too; `$$` stays a Compose escape.
  assert.deepEqual(namesIn(file('deploy/selfhost/a.sh', '# $NOTE_KEY\necho "$H_KEY" $I_TOKEN/x $MixedCase')), [
    'H_KEY',
    'I_TOKEN',
  ]);
  assert.deepEqual(namesIn(file('deploy/selfhost/docker-compose.yml', 'x: $J_KEY $$K_KEY')), ['J_KEY']);
});

test('FR-024 an unrecorded secret-shaped name fails; a record in another section or a wildcard does not count', () => {
  assert.deepEqual(gaps(reads('ACME_API_KEY'), record('none')).unrecorded, ['edge: ACME_API_KEY']);
  assert.deepEqual(gaps(reads('ELSEWHERE_API_KEY'), record('none')).unrecorded, ['edge: ELSEWHERE_API_KEY']);
  assert.deepEqual(gaps(reads('ACME_API_KEY'), record('`ACME_*`')).unrecorded, ['edge: ACME_API_KEY']);
  assert.deepEqual(gaps(reads('ACME_API_KEY'), record('`ACME_API_KEY`')), CLEAN);
});

test('FR-024 a key version folds into one name; public-prefixed, plain and reviewed names need no record', () => {
  assert.deepEqual(gaps(reads('ACME_KEY_V2'), record('none')).unrecorded, ['edge: ACME_KEY']);
  assert.deepEqual(gaps(reads('ACME_KEY_V2'), record('`ACME_KEY`')), CLEAN);
  assert.deepEqual(gaps(reads('VITE_ACME_KEY'), record('none')), CLEAN);
  assert.deepEqual(gaps(reads('BACKEND_URL'), record('none')), CLEAN);
  assert.deepEqual(gaps(reads('ACME_KEY_REUSED'), record('none'), { ACME_KEY_REUSED: 'an error code' }), CLEAN);
});

test('FR-024 a stale record, a missing section and an empty scope fail', () => {
  assert.deepEqual(gaps(reads('BACKEND_URL'), record('`GONE_API_KEY`')).stale, ['edge: GONE_API_KEY']);
  assert.deepEqual(gaps(reads('BACKEND_URL'), '## Other\n').missingSections, ['edge: Edge functions']);
  assert.equal(recordedNames('## Other\n', 'Edge functions'), null);
  assert.deepEqual(gaps([], record('none')).underscanned, ['edge: 0 files (floor 1)']);
});

test('FR-024 the secret words match the backend FR-023 rule', () => {
  const helper = read('backend/src/common/provider-key-census.helper.ts');
  const block = helper.slice(helper.indexOf('new Set('), helper.indexOf(".split(' ')"));
  const backend = [...block.matchAll(/'([^']*)'/g)].map((m) => m[1]).join('').split(' ').filter(Boolean);
  assert.deepEqual([...SECRET_WORDS].sort(), backend.filter((w) => /^[A-Z]+$/.test(w)).sort());
  for (const name of ['SLACK_WEBHOOK', 'DATABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'KEYSTORE_BASE64'])
    assert.equal(isSecretShaped(name), true, name);
  assert.equal(isSecretShaped('WEBHOOK_DRAIN_BATCH'), false);
});

/** A GitHub path filter as a RegExp: `*` stays in one segment, `**` crosses them; dot files match. */
const filter = (glob) =>
  new RegExp(
    `^${glob
      .split(/(\*\*\/|\*\*|\*)/)
      .map((part) => ({ '**/': '(?:.*/)?', '**': '.*', '*': '[^/]*' })[part] ?? part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
      .join('')}$`,
  );

test('FR-024 the repository: every scope is scanned and every consumed secret name is recorded', () => {
  // The workflow that runs this check must start on a change to anything the check reads.
  const lists = [...read('.github/workflows/workflow-guard-tests.yml').matchAll(/^ {4}paths:\n((?: {6}- .*\n)+)/gm)];
  assert.equal(lists.length, 2, 'push and pull_request path lists');
  const inputs = [
    'scripts/check-provider-key-custody.mjs',
    'scripts/check-public-secret-prefix.mjs',
    'backend/src/common/provider-key-census.helper.ts',
    RECORD_PATH,
    ...Object.keys(SCOPES).flatMap((s) => readScope(ROOT, s).map((f) => f.path)),
  ];
  for (const [, list] of lists) {
    const globs = [...list.matchAll(/- '([^']+)'/g)].map((m) => m[1]);
    assert.deepEqual(inputs.filter((rel) => !globs.some((g) => filter(g).test(rel))), []);
  }
  assert.deepEqual(Object.keys(SCOPES).sort(), ['ci', 'edge', 'local', 'selfhost']);
  const population = Object.fromEntries(Object.keys(SCOPES).map((s) => [s, readScope(ROOT, s)]));
  assert.deepEqual(custodyGaps(population, RECORD, SCOPES, NOT_A_SECRET), CLEAN);
  for (const [scope, files] of Object.entries(population)) {
    const shaped = files.flatMap(namesIn).filter(isSecretShaped);
    assert.ok(new Set(shaped).size >= 4, `${scope} reads too few secret names`);
    assert.ok(files.every((f) => !/(^|\/)\.env(\.local)?$/.test(f.path)), `${scope} read an .env file`);
    const seeded = { ...population, [scope]: [...files, file(files[0].path, seedFor(files[0].path))] };
    assert.deepEqual(custodyGaps(seeded, RECORD, SCOPES, NOT_A_SECRET).unrecorded, [`${scope}: ACMEPAY_API_KEY`]);
  }
});

/** The same unrecorded key, written the way each file kind consumes it. */
function seedFor(rel) {
  if (rel.endsWith('.ts')) return 'Deno.env.get("ACMEPAY_API_KEY");';
  if (rel.startsWith('.github/')) return '${{ secrets.ACMEPAY_API_KEY }}';
  if (rel.endsWith('.toml')) return 'k = "env(ACMEPAY_API_KEY)"';
  if (rel.endsWith('.sh') || rel.endsWith('.yml')) return 'x: ${ACMEPAY_API_KEY}';
  return '# ACMEPAY_API_KEY=\n';
}
