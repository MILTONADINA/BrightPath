#!/usr/bin/env node
// INV-VERIFY-038-SHRINK-ONLY: CLI mutations are proved by
// scripts/check-wire-contract-roundtrip.test.mjs.
/**
 * INV-VERIFY-078 / gate [93]: the wire-contract inventory ratchet.
 *
 * The per-field round trip itself is the backend repo-contract test
 * (backend/src/common/validation/wire-contract-roundtrip.repo-contract.test.ts).
 * This checker owns what that test cannot see by itself:
 *   - the generated inventory (scripts/wire-contract-inventory.json) is fresh:
 *     regenerating it from the Prisma DMMF + backend source + openapi.json
 *     reproduces the committed file exactly;
 *   - the inventory floor: fields total / mapped fields never drop below the
 *     baseline, and an empty walk is a FAIL, never a pass;
 *   - a column published under another name is mapped only through a reviewed
 *     entry of scripts/wire-contract-renames.json with the same evidence; a bad
 *     or unused entry fails;
 *   - the `unmapped` list may only shrink: a field that becomes unmapped and is
 *     not in the baseline fails; a baseline entry that is now mapped must be
 *     removed (--update), so the debt cannot be quietly re-grown.
 *
 * Usage:
 *   node scripts/check-wire-contract-roundtrip.mjs                  check
 *   node scripts/check-wire-contract-roundtrip.mjs --write          regenerate inventory
 *   node scripts/check-wire-contract-roundtrip.mjs --update         tighten (shrink-only, shared helper)
 *   node scripts/check-wire-contract-roundtrip.mjs --selftest       mutation proof (INV-VERIFY-001):
 *     fixture backends in temp dirs through the real builder + evaluate
 *     (scripts/lib/wire-contract-selftest.mjs); exits 1 on any misclassification
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildInventory, loadDmmfModels } from './lib/wire-contract-inventory.mjs';
import { runSelftest } from './lib/wire-contract-selftest.mjs';
import { compareIdentityDebt, updateShrinkOnlyRatchet } from './shrink-only-ratchet.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const INVENTORY_PATH = 'scripts/wire-contract-inventory.json';
export const BASELINE_PATH = 'scripts/wire-contract-baseline.json';

const key = (e) => `${e.model}.${e.field}`;

/** Pure evaluation. Returns the list of failures; an empty list is a pass. */
export function evaluate({ fresh, committed, baseline }) {
  const failures = [];
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (!isObj(baseline) || !Number.isInteger(baseline.inventoryFloor)
    || !Number.isInteger(baseline.mappedFloor) || !Array.isArray(baseline.unmapped)
    || !Array.isArray(baseline.knownMismatches)) {
    return ['baseline is missing or malformed (need inventoryFloor, mappedFloor, unmapped[], knownMismatches[])'];
  }
  if (baseline.inventoryFloor < 1 || baseline.mappedFloor < 1) {
    failures.push('baseline floors must be positive: a zero floor certifies an empty walk');
  }
  if (!isObj(fresh) || !isObj(fresh.totals) || !Array.isArray(fresh.mapped) || !Array.isArray(fresh.unmapped)) {
    return [...failures, 'regenerated inventory is missing or malformed'];
  }
  failures.push(...(fresh.renameProblems ?? []));
  const { totals } = fresh;
  if (!(totals.fields > 0)) failures.push('inventory walked zero Decimal/Date fields: an empty walk is a FAIL');
  if (fresh.mapped.length === 0) failures.push('inventory maps zero fields to the API: an empty mapping is a FAIL');
  if (totals.mappedFields + fresh.unmapped.length !== totals.fields) {
    failures.push('inventory totals are inconsistent (fields != mapped + unmapped)');
  }
  if (totals.fields < baseline.inventoryFloor) {
    failures.push(`inventory floor: ${totals.fields} fields < floor ${baseline.inventoryFloor}`);
  }
  if (totals.mappedFields < baseline.mappedFloor) {
    failures.push(`mapped floor: ${totals.mappedFields} mapped fields < floor ${baseline.mappedFloor}`);
  }
  // A floor is the reviewed measurement and may only rise: one below the measured
  // total was lowered by hand (or the tree grew and --update has not sealed it).
  if (baseline.inventoryFloor < totals.fields) {
    failures.push(`inventoryFloor ${baseline.inventoryFloor} is below the measured ${totals.fields}: a floor may only rise (run --update)`);
  }
  if (baseline.mappedFloor < totals.mappedFields) {
    failures.push(`mappedFloor ${baseline.mappedFloor} is below the measured ${totals.mappedFields}: a floor may only rise (run --update)`);
  }
  const allowed = new Set(baseline.unmapped);
  const current = new Set(fresh.unmapped.map(key));
  for (const k of current) if (!allowed.has(k)) failures.push(`new unmapped field not in baseline: ${k}`);
  for (const k of allowed) {
    if (!current.has(k)) failures.push(`baseline lists ${k} as unmapped but it is mapped or gone: run --update`);
  }
  if (!isObj(committed)) failures.push(`committed ${INVENTORY_PATH} is missing or malformed`);
  else if (JSON.stringify(committed) !== JSON.stringify(fresh)) {
    failures.push(`committed ${INVENTORY_PATH} is stale: run node scripts/check-wire-contract-roundtrip.mjs --write`);
  }
  return failures;
}

const identity = (v) => (typeof v === 'string' ? v : JSON.stringify(v));

/**
 * Shared-helper comparator. The identity debts (unmapped fields, known
 * mismatches) use the shared identity comparison: an identity that appears is
 * growth. The floors are not debt: a measured total below a reviewed floor is a
 * regression, a total above it is the tightening an update seals.
 */
export function compareWireContract(current, baseline) {
  const unmapped = compareIdentityDebt(current.unmapped, baseline.unmapped);
  const mismatches = compareIdentityDebt(current.knownMismatches.map(identity), baseline.knownMismatches.map(identity));
  const regressions = [
    ...unmapped.regressions.map((r) => `unmapped ${r}`),
    ...mismatches.regressions.map((r) => `known mismatch ${r}`),
  ];
  const improvements = [
    ...unmapped.improvements.map((i) => `unmapped ${i}`),
    ...mismatches.improvements.map((i) => `known mismatch ${i}`),
  ];
  for (const [name, now, reviewed] of [
    ['inventoryFloor', current.inventoryFloor, baseline.inventoryFloor],
    ['mappedFloor', current.mappedFloor, baseline.mappedFloor],
  ]) {
    if (now < reviewed) regressions.push(`${name} fell ${reviewed} -> ${now}`);
    if (now > reviewed) improvements.push(`${name} rose ${reviewed} -> ${now}`);
  }
  return { regressions, improvements };
}

function parseWireBaseline(text) {
  const b = JSON.parse(text);
  const isObj = b !== null && typeof b === 'object' && !Array.isArray(b);
  if (!isObj || !Number.isInteger(b.inventoryFloor) || !Number.isInteger(b.mappedFloor)
    || !Array.isArray(b.unmapped) || !Array.isArray(b.knownMismatches)) {
    throw new Error('need inventoryFloor, mappedFloor, unmapped[], knownMismatches[]');
  }
  return { ...b, unmapped: b.unmapped.map(identity) };
}

/**
 * `--update`: the only baseline writer, and it is the shared shrink-only
 * transition (scripts/shrink-only-ratchet.mjs). Growth of the unmapped list or
 * the known mismatches, or a floor that fell, is refused by the helper.
 */
export function updateBaseline({ baselinePath, fresh, knownMismatches }) {
  return updateShrinkOnlyRatchet({
    baselinePath,
    current: {
      inventoryFloor: fresh.totals.fields,
      mappedFloor: fresh.totals.mappedFields,
      unmapped: fresh.unmapped.map(key).sort(),
      knownMismatches,
    },
    parseBaseline: parseWireBaseline,
    compare: compareWireContract,
    serialize: (current) => `${JSON.stringify(current, null, 2)}\n`,
    label: 'wire-contract baseline',
  });
}

function readJson(path) {
  const full = resolve(REPO_ROOT, path);
  if (!existsSync(full)) return null;
  try { return JSON.parse(readFileSync(full, 'utf8')); } catch { return null; }
}

function regenerate() {
  return buildInventory({
    repoRoot: REPO_ROOT,
    dmmfModels: loadDmmfModels(REPO_ROOT),
    schemaText: readFileSync(resolve(REPO_ROOT, 'backend/prisma/schema.prisma'), 'utf8'),
    openapi: JSON.parse(readFileSync(resolve(REPO_ROOT, 'backend/openapi.json'), 'utf8')),
  });
}

function main(argv) {
  if (argv.includes('--selftest')) return runSelftest(evaluate);
  const fresh = regenerate();
  // A refused rename entry seals nothing: neither the inventory nor the baseline.
  if (fresh.renameProblems && (argv.includes('--write') || argv.includes('--update'))) {
    for (const f of fresh.renameProblems) console.error(`FAIL: ${f}`);
    return 1;
  }
  if (argv.includes('--write')) {
    writeFileSync(resolve(REPO_ROOT, INVENTORY_PATH), `${JSON.stringify(fresh, null, 2)}\n`);
    console.log(`wrote ${INVENTORY_PATH}: ${JSON.stringify(fresh.totals)}`);
    return 0;
  }
  const baseline = readJson(BASELINE_PATH);
  if (argv.includes('--update')) {
    const transition = updateBaseline({
      baselinePath: resolve(REPO_ROOT, BASELINE_PATH),
      fresh,
      knownMismatches: baseline?.knownMismatches ?? [],
    });
    console.log(`${transition.changed ? 'tightened' : 'unchanged'} baseline: floor ${fresh.totals.fields}, `
      + `mapped floor ${fresh.totals.mappedFields}, unmapped ${fresh.unmapped.length}`);
    return 0;
  }
  const failures = evaluate({ fresh, committed: readJson(INVENTORY_PATH), baseline });
  if (failures.length > 0) {
    for (const f of failures) console.error(`FAIL: ${f}`);
    return 1;
  }
  const t = fresh.totals;
  console.log(`PASS: wire-contract inventory ${t.fields} fields (${t.decimal} Decimal, ${t.date} Date), `
    + `${t.mappedFields} mapped, ${t.unmapped} unmapped (baseline ${baseline.unmapped.length}), `
    + `${baseline.knownMismatches.length} known mismatches`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) { console.error(`FAIL: ${error instanceof Error ? error.message : String(error)}`); process.exitCode = 1; }
}
