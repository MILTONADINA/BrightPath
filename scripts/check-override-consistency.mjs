#!/usr/bin/env node
/**
 * Feature 80 FR-021 (INV-STRUCT-005, INV-STRUCT-007): a security override
 * pinned in more than one manifest must pin the same specifier in each. The
 * root workspace uses `pnpm.overrides`; the backend (npm) uses `overrides`
 * (nested objects are flattened as `parent>child`). A zero-override scan fails,
 * and so does a manifest that is missing or contributes fewer than
 * MIN_OVERRIDES_PER_MANIFEST overrides: removing one manifest's overrides block
 * is a removed scanner target, not agreement (US-80.3).
 * Exact root dependency pins must also agree with deno.lock's workspace
 * metadata, even when a package is not imported by the Edge test graph.
 *
 * Usage: node scripts/check-override-consistency.mjs [--selftest] [--root <dir>]
 * `--selftest` (INV-VERIFY-001) feeds the detectors hostile manifests and fails
 * unless each is classified as the defect it is; the gate runs it first.
 * Wired as gate [78] in scripts/ci-local-gates.sh and in the dependency-audit
 * job of .github/workflows/security.yml.
 *
 * Mirrors compareOverrides in backend/src/common/production-licenses.helper.ts.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MANIFESTS = {
  'package.json': ['pnpm', 'overrides'],
  'backend/package.json': ['overrides'],
};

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
      if (prior && prior.spec !== spec)
        mismatches.push(`${pkg}: ${prior.manifest}=${prior.spec} ${manifest}=${spec}`);
      if (!prior) seen.set(pkg, { manifest, spec });
    }
  return { population, mismatches };
}

export const MIN_OVERRIDES_PER_MANIFEST = 1;

export function readManifests(root = ROOT) {
  const out = {};
  for (const [file, keys] of Object.entries(MANIFESTS)) {
    let node = JSON.parse(readFileSync(path.join(root, file), 'utf8'));
    for (const k of keys) node = node?.[k];
    out[file] = flatten(node);
  }
  return out;
}

/** Manifests whose override block vanished or shrank below the floor. */
export function underpopulated(manifests, min = MIN_OVERRIDES_PER_MANIFEST) {
  return Object.keys(MANIFESTS).filter((file) => Object.keys(manifests[file] ?? {}).length < min);
}

export function compareDenoWorkspacePins(manifest, lock) {
  const dependencies = lock?.workspace?.packageJson?.dependencies;
  if (
    !Array.isArray(dependencies) ||
    dependencies.some((entry) => typeof entry !== 'string' || !/^npm:.+@.+$/.test(entry))
  ) {
    return ['deno.lock workspace.packageJson.dependencies must be an array of npm specifiers'];
  }
  const errors = [];
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    for (const [name, version] of Object.entries(manifest[field] ?? {})) {
      if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(version)) continue;
      const prefix = `npm:${name}@`;
      const recorded = dependencies
        .filter((entry) => entry.startsWith(prefix))
        .map((entry) => entry.slice(prefix.length));
      if (recorded.length !== 1 || recorded[0] !== version) {
        errors.push(
          `${name}: package.json=${version} deno.lock=${recorded.join(',') || 'missing'}`
        );
      }
    }
  }
  return errors;
}

export function runCheck(root = ROOT) {
  let manifests;
  try {
    manifests = readManifests(root);
  } catch (e) {
    return { errors: [`manifest unreadable: ${e.message}`], population: 0 };
  }
  const errors = underpopulated(manifests).map(
    (f) => `${f} has fewer than ${MIN_OVERRIDES_PER_MANIFEST} override(s)`
  );
  const r = compareOverrides(manifests);
  if (r.population === 0) errors.push('zero overrides found');
  errors.push(...r.mismatches);
  try {
    const manifest = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
    const lock = JSON.parse(readFileSync(path.join(root, 'deno.lock'), 'utf8'));
    errors.push(...compareDenoWorkspacePins(manifest, lock));
  } catch (e) {
    errors.push(`deno.lock unreadable: ${e.message}`);
  }
  return { errors, population: r.population };
}

/** Hostile cases: each must be caught, and agreement must stay clean. */
export function selftest() {
  const failures = [];
  const expect = (name, ok) => ok || failures.push(name);
  const split = compareOverrides({ a: { x: '1.0.0' }, b: { x: '2.0.0' } });
  expect('differing pins for one package are a mismatch', split.mismatches.length === 1);
  const same = compareOverrides({ a: { x: '1.0.0' }, b: { x: '1.0.0' } });
  expect(
    'identical pins are not a mismatch',
    same.mismatches.length === 0 && same.population === 2
  );
  expect(
    'zero overrides read as an empty population',
    compareOverrides({ a: {}, b: {} }).population === 0
  );
  const emptied = { 'package.json': { x: '1' }, 'backend/package.json': {} };
  expect(
    'an emptied manifest block is underpopulated',
    underpopulated(emptied).join() === 'backend/package.json'
  );
  expect('nested overrides flatten to parent>child', flatten({ p: { c: '1' } })['p>c'] === '1');
  const missing = runCheck('/nonexistent-selftest-root');
  expect(
    'an unreadable root fails closed',
    missing.errors.length === 1 && missing.population === 0
  );
  const manifest = { devDependencies: { pg: '8.23.1' } };
  const denoLock = (version) => ({
    workspace: { packageJson: { dependencies: [`npm:pg@${version}`] } },
  });
  expect(
    'Deno workspace drift is rejected',
    compareDenoWorkspacePins(manifest, denoLock('8.22.0')).length === 1
  );
  expect(
    'Deno workspace agreement passes',
    compareDenoWorkspacePins(manifest, denoLock('8.23.1')).length === 0
  );
  expect(
    'missing Deno workspace metadata fails closed',
    compareDenoWorkspacePins(manifest, {}).length === 1
  );
  return failures;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) {
    const failures = selftest();
    if (failures.length) {
      for (const f of failures) console.error(`override-consistency: SELFTEST FAIL ${f}`);
      process.exit(1);
    }
    console.log('override-consistency: SELFTEST PASS 9 hostile cases classified');
    process.exit(0);
  }
  const at = args.indexOf('--root');
  const r = runCheck(at >= 0 && args[at + 1] ? path.resolve(args[at + 1]) : ROOT);
  if (r.errors.length) {
    for (const m of r.errors) console.error(`override-consistency: FAIL ${m}`);
    process.exit(1);
  }
  console.log(`override-consistency: PASS overrides=${r.population}`);
}
