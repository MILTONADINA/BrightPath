#!/usr/bin/env node
// INV-VERIFY-090 (catalogue completeness) extension, row 84c: every Edge
// Function and every control-plane operation enumerated from SOURCE must have a
// typed release-catalogue row (RELEASE_CATALOGUE_ENTRIES, binding === its
// operation id, e.g. `edge:health`), or be named in the shrink-only allowlist
// scripts/edge-control-plane-rows.allowlist.json.
//
// Shrink-only is enforced against the merge base, not against the file itself:
// the allowlist of `git merge-base origin/dev HEAD` is the ceiling (ids and
// count). When the file does not exist at the base, the CURRENT list is the
// ceiling and the checker says so. Editing the ids and the recorded ceiling in
// one change therefore no longer passes.
//
// Fails (exit 1) when
//   - the walk is empty (no Edge Function, or no control-plane operation);
//   - an operation has neither a row nor an allowlist entry (NO_ROW);
//   - an allowlist entry names an operation that no longer exists (STALE);
//   - an allowlisted operation already has a row (ROW_EXISTS: remove the entry);
//   - the allowlist repeats an id (DUPLICATE) or exceeds its ceiling
//     (GROWN): the ceiling is the count when the check was introduced and only
//     ever shrinks with the list;
//   - an id is present that the base allowlist did not have (GROWN_VS_BASE), or
//     the recorded ceiling is higher than the base ceiling (CEILING_RAISED).
// Gate [6] (backend/operation-catalogue.json and release-catalogue checks) is
// unchanged. No network, no secrets, no application code executed.
//
// Usage: node scripts/check-edge-control-plane-rows.mjs

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { compareIdentityDebt, compareScalarDebt } from './shrink-only-ratchet.mjs';
import { enumerateOperations } from './generate-operation-catalogue.mjs';
import { ENTRIES_RELATIVE_PATH, loadCatalogueEntries } from './check-release-catalogue.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(SCRIPT_DIR, '..');
export const ALLOWLIST_RELATIVE_PATH = 'scripts/edge-control-plane-rows.allowlist.json';
export const ALLOWLIST_SCHEMA = 'brightpath.edge-control-plane-rows-allowlist.v1';
const SURFACES = ['edge-function', 'control-plane'];

/**
 * Pure verdict. `operations`: {id, surface}; `rowBindings`: Set; `allowlist`:
 * {ceiling, ids}; `baseAllowlist`: the merge-base allowlist {ceiling, ids}, or
 * null/undefined when none exists (the current list is then the ceiling).
 */
export function checkEdgeControlPlaneRows(operations, rowBindings, allowlist, baseAllowlist = null) {
  const failures = [];
  // No base file: the current list is the ceiling (nothing can be newer than itself).
  if (baseAllowlist) {
    for (const item of compareIdentityDebt(allowlist.ids, baseAllowlist.ids).regressions) {
      failures.push({ defect: 'GROWN_VS_BASE', subject: item });
    }
    if (Number.isInteger(allowlist.ceiling)) {
      for (const item of compareScalarDebt(allowlist.ceiling, baseAllowlist.ceiling).regressions) {
        failures.push({ defect: 'CEILING_RAISED', subject: item });
      }
    }
  }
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

/** Allowlist at the merge base with origin/dev, or null when the file is absent there. */
export function loadBaseAllowlist(root, baseRef = 'origin/dev') {
  const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const mergeBase = git(['merge-base', baseRef, 'HEAD']).trim();
  try {
    git(['cat-file', '-e', `${mergeBase}:${ALLOWLIST_RELATIVE_PATH}`]);
  } catch {
    return null;
  }
  const doc = JSON.parse(git(['show', `${mergeBase}:${ALLOWLIST_RELATIVE_PATH}`]));
  if (doc.schema !== ALLOWLIST_SCHEMA || !Array.isArray(doc.ids)) {
    throw new Error(`unrecognized allowlist schema at merge base ${mergeBase}`);
  }
  return doc;
}

export function main(root = DEFAULT_ROOT) {
  const operations = enumerateOperations(root);
  const rows = loadCatalogueEntries(join(root, ENTRIES_RELATIVE_PATH), root);
  const baseAllowlist = loadBaseAllowlist(root);
  if (!baseAllowlist) {
    process.stdout.write(
      'edge-control-plane-rows: allowlist absent at the merge base; the CURRENT list is the ceiling\n',
    );
  }
  const verdict = checkEdgeControlPlaneRows(
    operations,
    new Set(rows.map((e) => e.binding)),
    loadAllowlist(join(root, ALLOWLIST_RELATIVE_PATH)),
    baseAllowlist,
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
