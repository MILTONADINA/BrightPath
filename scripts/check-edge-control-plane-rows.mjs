#!/usr/bin/env node
// INV-VERIFY-090 (catalogue completeness) extension, row 84c: every Edge
// Function and every control-plane operation enumerated from SOURCE must have a
// typed release-catalogue row (RELEASE_CATALOGUE_ENTRIES, binding === its
// operation id, e.g. `edge:health`), or be named in the shrink-only allowlist
// scripts/edge-control-plane-rows.allowlist.json.
//
// Fails (exit 1) when
//   - the walk is empty (no Edge Function, or no control-plane operation);
//   - an operation has neither a row nor an allowlist entry (NO_ROW);
//   - an allowlist entry names an operation that no longer exists (STALE);
//   - an allowlisted operation already has a row (ROW_EXISTS: remove the entry);
//   - the allowlist repeats an id (DUPLICATE) or exceeds its ceiling
//     (GROWN): the ceiling is the count when the check was introduced and only
//     ever shrinks with the list.
// Gate [6] (backend/operation-catalogue.json and release-catalogue checks) is
// unchanged. No network, no secrets, no application code executed.
//
// Usage: node scripts/check-edge-control-plane-rows.mjs

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { enumerateOperations } from './generate-operation-catalogue.mjs';
import { ENTRIES_RELATIVE_PATH, loadCatalogueEntries } from './check-release-catalogue.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(SCRIPT_DIR, '..');
export const ALLOWLIST_RELATIVE_PATH = 'scripts/edge-control-plane-rows.allowlist.json';
export const ALLOWLIST_SCHEMA = 'brightpath.edge-control-plane-rows-allowlist.v1';
const SURFACES = ['edge-function', 'control-plane'];

/** Pure verdict. `operations`: {id, surface}; `rowBindings`: Set; `allowlist`: {ceiling, ids}. */
export function checkEdgeControlPlaneRows(operations, rowBindings, allowlist) {
  const failures = [];
  const scoped = operations.filter((op) => SURFACES.includes(op.surface));
  for (const surface of SURFACES) {
    if (!scoped.some((op) => op.surface === surface)) {
      failures.push({ defect: 'EMPTY_WALK', subject: surface });
    }
  }
  const ids = new Set(scoped.map((op) => op.id));
  const listed = new Set();
  for (const id of allowlist.ids) {
    if (listed.has(id)) failures.push({ defect: 'DUPLICATE', subject: id });
    listed.add(id);
    if (!ids.has(id)) failures.push({ defect: 'STALE', subject: id });
    else if (rowBindings.has(id)) failures.push({ defect: 'ROW_EXISTS', subject: id });
  }
  if (!Number.isInteger(allowlist.ceiling) || allowlist.ids.length > allowlist.ceiling) {
    failures.push({ defect: 'GROWN', subject: `${allowlist.ids.length} > ${allowlist.ceiling}` });
  }
  for (const id of [...ids].sort()) {
    if (!rowBindings.has(id) && !listed.has(id)) failures.push({ defect: 'NO_ROW', subject: id });
  }
  return { ok: failures.length === 0, failures, checked: scoped.length };
}

export function loadAllowlist(path) {
  const doc = JSON.parse(readFileSync(path, 'utf8'));
  if (doc.schema !== ALLOWLIST_SCHEMA || !Array.isArray(doc.ids)) {
    throw new Error(`unrecognized allowlist schema in ${path}`);
  }
  return doc;
}

export function main(root = DEFAULT_ROOT) {
  const operations = enumerateOperations(root);
  const rows = loadCatalogueEntries(join(root, ENTRIES_RELATIVE_PATH), root);
  const verdict = checkEdgeControlPlaneRows(
    operations,
    new Set(rows.map((e) => e.binding)),
    loadAllowlist(join(root, ALLOWLIST_RELATIVE_PATH)),
  );
  for (const f of verdict.failures) process.stderr.write(`edge-control-plane-rows: ${f.defect} ${f.subject}\n`);
  process.stdout.write(
    `edge-control-plane-rows: checked=${verdict.checked} failures=${verdict.failures.length}\n`,
  );
  return verdict.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = main();
  } catch (error) {
    process.stderr.write(`edge-control-plane-rows: ERROR ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
