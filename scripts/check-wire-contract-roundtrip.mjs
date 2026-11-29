#!/usr/bin/env node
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
 *   - the `unmapped` list may only shrink: a field that becomes unmapped and is
 *     not in the baseline fails; a baseline entry that is now mapped must be
 *     removed (--update-baseline), so the debt cannot be quietly re-grown.
 *
 * Usage:
 *   node scripts/check-wire-contract-roundtrip.mjs                  check
 *   node scripts/check-wire-contract-roundtrip.mjs --write          regenerate inventory
 *   node scripts/check-wire-contract-roundtrip.mjs --update-baseline  tighten (shrink-only)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildInventory, loadDmmfModels } from './lib/wire-contract-inventory.mjs';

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
  const allowed = new Set(baseline.unmapped);
  const current = new Set(fresh.unmapped.map(key));
  for (const k of current) if (!allowed.has(k)) failures.push(`new unmapped field not in baseline: ${k}`);
  for (const k of allowed) {
    if (!current.has(k)) failures.push(`baseline lists ${k} as unmapped but it is mapped or gone: run --update-baseline`);
  }
  if (!isObj(committed)) failures.push(`committed ${INVENTORY_PATH} is missing or malformed`);
  else if (JSON.stringify(committed) !== JSON.stringify(fresh)) {
    failures.push(`committed ${INVENTORY_PATH} is stale: run node scripts/check-wire-contract-roundtrip.mjs --write`);
  }
  return failures;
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
  const fresh = regenerate();
  if (argv.includes('--write')) {
    writeFileSync(resolve(REPO_ROOT, INVENTORY_PATH), `${JSON.stringify(fresh, null, 2)}\n`);
    console.log(`wrote ${INVENTORY_PATH}: ${JSON.stringify(fresh.totals)}`);
    return 0;
  }
  const baseline = readJson(BASELINE_PATH);
  if (argv.includes('--update-baseline')) {
    const next = {
      inventoryFloor: fresh.totals.fields,
      mappedFloor: fresh.totals.mappedFields,
      unmapped: fresh.unmapped.map(key).sort(),
      knownMismatches: baseline?.knownMismatches ?? [],
    };
    if (baseline) {
      const grew = next.unmapped.filter((k) => !baseline.unmapped.includes(k));
      if (grew.length > 0 || next.inventoryFloor < baseline.inventoryFloor
        || next.mappedFloor < baseline.mappedFloor) {
        console.error(`FAIL: the baseline may only tighten; refusing to grow it (${grew.length} new unmapped)`);
        return 1;
      }
    }
    writeFileSync(resolve(REPO_ROOT, BASELINE_PATH), `${JSON.stringify(next, null, 2)}\n`);
    console.log(`baseline: floor ${next.inventoryFloor}, mapped floor ${next.mappedFloor}, unmapped ${next.unmapped.length}`);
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
