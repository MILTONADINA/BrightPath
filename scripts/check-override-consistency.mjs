#!/usr/bin/env node
/**
 * Feature 80 FR-021 (INV-STRUCT-005, INV-STRUCT-007): a security override
 * pinned in more than one manifest must pin the same specifier in each. The
 * root workspace uses `pnpm.overrides`; the backend (npm) uses `overrides`
 * (nested objects are flattened as `parent>child`). A zero-override scan fails.
 *
 * Mirrors compareOverrides in backend/src/common/production-licenses.helper.ts.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MANIFESTS = { 'package.json': ['pnpm', 'overrides'], 'backend/package.json': ['overrides'] };

export function flatten(overrides, prefix = '') {
  const out = {};
  for (const [k, v] of Object.entries(overrides ?? {})) {
    const key = prefix ? `${prefix}>${k}` : k;
    if (v && typeof v === 'object') Object.assign(out, flatten(v, key));
    else out[key] = String(v);
  }
  return out;
}

export function compareOverrides(manifests) {
  const seen = new Map();
  const mismatches = [];
  let population = 0;
  for (const [manifest, overrides] of Object.entries(manifests))
    for (const [pkg, spec] of Object.entries(overrides)) {
      population += 1;
      const prior = seen.get(pkg);
      if (prior && prior.spec !== spec) mismatches.push(`${pkg}: ${prior.manifest}=${prior.spec} ${manifest}=${spec}`);
      if (!prior) seen.set(pkg, { manifest, spec });
    }
  return { population, mismatches };
}

export function readManifests(root = ROOT) {
  const out = {};
  for (const [file, keys] of Object.entries(MANIFESTS)) {
    let node = JSON.parse(readFileSync(path.join(root, file), 'utf8'));
    for (const k of keys) node = node?.[k];
    out[file] = flatten(node);
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const r = compareOverrides(readManifests());
  if (r.population === 0) {
    console.error('override-consistency: FAIL zero overrides found');
    process.exit(1);
  }
  if (r.mismatches.length) {
    for (const m of r.mismatches) console.error(`override-consistency: FAIL ${m}`);
    process.exit(1);
  }
  console.log(`override-consistency: PASS overrides=${r.population}`);
}
