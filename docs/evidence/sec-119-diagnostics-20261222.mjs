// SEC-119 diagnostic evidence only; consumes retained local outputs, never runs tests or connects to a database.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import {
  buildInventories,
  scanCryptoSource,
  withoutLines,
} from '../../scripts/lib/security-inventory-scan.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const proof = process.argv[2];
assert.ok(proof, 'Supply the retained SEC-119 output directory');
const base = 'cd07ab1cfa';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const before = readJson(join(proof, 'base-coverage/coverage-final.json'));
const after = readJson(join(proof, 'restored-coverage/coverage-final.json'));
const prefix = 'backend/src/finance-adjustments/finance-settlement';
const production = [
  `${prefix}-custody-holder.helper.ts`,
  `${prefix}s.service.ts`,
  'backend/src/finance/legacy-settlement-delegation.service.ts',
];

function moduleStatements(coverage, module) {
  const hits = Object.entries(coverage)
    .filter(([path]) => path.startsWith(join(root, 'backend/src', module) + '/'))
    .flatMap(([, file]) => Object.values(file.s));
  const covered = hits.filter((n) => n > 0).length;
  return { covered, total: hits.length, percentage: Math.floor(covered / hits.length * 10000) / 100 };
}
for (const module of ['finance-adjustments', 'finance']) {
  const old = moduleStatements(before, module);
  const now = moduleStatements(after, module);
  assert.ok(now.percentage >= old.percentage, `Statement coverage dropped for ${module}`);
  console.log(`SEC119_MODULE_STATEMENTS module=${module} base=${old.percentage}%(${old.covered}/${old.total}) restored=${now.percentage}%(${now.covered}/${now.total})`);
}

const uncovered = [];
for (const path of production) {
  const file = after[join(root, path)];
  assert.ok(file, `Missing coverage: ${path}`);
  const isNew = path.endsWith('custody-holder.helper.ts');
  const changed = new Set();
  if (!isNew) {
    const diff = git('diff', '--unified=0', base, '--', path);
    for (const match of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
      const start = Number(match[1]);
      const count = match[2] === undefined ? 1 : Number(match[2]);
      for (let n = start; n < start + count; n++) changed.add(n);
    }
  }
  const changedSpan = (loc) => isNew || [...changed].some((line) => line >= loc.start.line && line <= loc.end.line);
  for (const [id, loc] of Object.entries(file.statementMap)) {
    if (changedSpan(loc) && file.s[id] === 0) uncovered.push(`${path}:${loc.start.line}:statement`);
  }
  for (const [id, fn] of Object.entries(file.fnMap)) {
    if (changedSpan(fn.loc) && file.f[id] === 0) uncovered.push(`${path}:${fn.loc.start.line}:function`);
  }
  const covered = Object.values(file.s).filter((n) => n > 0).length;
  console.log(`SEC119_SOURCE_COVERAGE file=${path} statements=${covered}/${Object.keys(file.s).length}`);
}
assert.deepEqual(uncovered, []);
console.log('SEC119_CHANGED_COVERAGE uncovered_statements=0 uncovered_functions=0');

const changedPaths = [...new Set([
  ...git('diff', '--name-only', base).split('\n'),
  ...git('ls-files', '--others', '--exclude-standard').split('\n'),
])].filter(Boolean).sort();
const allowed = (path) => path.startsWith(prefix) ||
  path === 'backend/src/finance-adjustments/dto/finance-adjustments-settlement.dto.ts' ||
  path.startsWith('backend/src/finance/legacy-settlement') ||
  path.startsWith('docs/evidence/sec-119-');
assert.deepEqual(changedPaths.filter((path) => !allowed(path)), []);
console.log(`SEC119_LANES changed_files=${changedPaths.length} outside_lane=0`);
for (const path of production.filter((path) => path.endsWith('.service.ts'))) {
  const lines = readFileSync(join(root, path), 'utf8').trimEnd().split('\n').length;
  assert.ok(lines <= 200);
  console.log(`SEC119_SERVICE_CAP file=${path} lines=${lines} cap=200`);
}
for (const [path, needle] of [
  ['apps/portal/src/pages/finance/adjustments/components/SettlementFormFields.tsx', 'The staff member who holds'],
  ['apps/portal/src/pages/finance/adjustments/settlement-form-helper.ts', 'custody_holder_id: v.custody_holder_id'],
  [production[0], '? { user_id: p.actorId }'],
  [production[0], ': { id: staffId }'],
  [production[1], 'custody_holder_id: custodyHolderId'],
  [production[2], "return this.settlements.record(principal, dto, 'actor_user_id')"],
]) {
  const lines = readFileSync(join(root, path), 'utf8').split('\n');
  const index = lines.findIndex((line) => line.includes(needle));
  assert.ok(index >= 0);
  console.log(`SEC119_IDENTITY ${path}:${index + 1}: ${lines[index].trim()}`);
}

// No inventory regeneration is performed: the lane explicitly forbids these files.
const generated = buildInventories();
for (const name of ['egress', 'crypto']) {
  const filename = name === 'crypto' ? 'crypto-inventory.json' : 'egress-inventory.json';
  const committed = readJson(join(root, 'docs/security/inventories', filename));
  console.log(`SEC119_INVENTORY kind=${name} current=${isDeepStrictEqual(withoutLines(committed), withoutLines(generated[name]))}`);
  if (name === 'crypto') {
    const oldFiles = new Map(committed.files.map((entry) => [entry.file, entry]));
    for (const entry of generated.crypto.files) {
      const previous = oldFiles.get(entry.file);
      if (!isDeepStrictEqual(withoutLines(previous), withoutLines(entry))) {
        console.log(`SEC119_INVENTORY_DRIFT file=${entry.file}`);
      }
      oldFiles.delete(entry.file);
    }
    for (const path of oldFiles.keys()) console.log(`SEC119_INVENTORY_DRIFT removed=${path}`);
  }
}
for (const path of production) {
  const source = readFileSync(join(root, path), 'utf8');
  const old = path.endsWith('custody-holder.helper.ts') ? '' : execFileSync('git', ['show', `${base}:${path}`], { cwd: root, encoding: 'utf8' });
  assert.deepEqual(withoutLines(scanCryptoSource(path, source)), withoutLines(scanCryptoSource(path, old)));
}
console.log('SEC119_CRYPTO_PROJECTION changed_production_sources_equal_base=true');
assert.equal(git('diff', base, '--', 'backend/src/assets/journeys/asj-alerts-page.helper.ts', 'docs/security/inventories/crypto-inventory.json'), '');
console.log('SEC119_INVENTORY_BASE_INPUTS_UNCHANGED source=backend/src/assets/journeys/asj-alerts-page.helper.ts inventory=docs/security/inventories/crypto-inventory.json');

for (const label of ['base', 'mutation', 'restored', 'g52', 'settlement-edges', 'legacy-service', 'out-of-lane-rows', 'out-of-lane-alias', 'out-of-lane-collection']) {
  const lines = readFileSync(join(proof, label + '.log'), 'utf8').trimEnd().split('\n');
  const summary = lines.find((line) => /^Tests:/.test(line));
  assert.ok(summary, `No test summary: ${label}`);
  console.log(`SEC119_TEST phase=${label} ${summary}`);
  console.log(`SEC119_TEST_LAST phase=${label} ${lines.at(-1)}`);
  const refusal = lines.find((line) => /TypeError:|\+ "actor_user_id"/.test(line));
  if (refusal) console.log(`SEC119_TEST_ERROR phase=${label} ${refusal.trim()}`);
}
console.log('SEC119_DIAGNOSTICS_PASS');
