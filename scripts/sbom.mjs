#!/usr/bin/env node
/**
 * Feature 80 FR-022 / O-80-6: CycloneDX 1.5 JSON SBOM per deployable surface.
 *
 *   node scripts/sbom.mjs generate <surface> <out.json>
 *   node scripts/sbom.mjs verify   <surface> <sbom.json>
 *   node scripts/sbom.mjs all      <out-dir>
 *
 * Every SBOM is generated from the surface's COMMITTED lockfile alone, never
 * from an installed node_modules tree:
 *   - backend (npm, backend/package-lock.json): the exact pinned
 *     @cyclonedx/cyclonedx-npm in --package-lock-only --omit dev mode, run on a
 *     staged copy of backend/package.json + backend/package-lock.json.
 *     --ignore-npm-errors is passed because npm ls marks satisfied edges under an
 *     `overrides` entry as "invalid" (ELSPROBLEMS) even for a consistent lockfile;
 *     the component list is NOT trusted on that basis: the closure check below
 *     must accept it.
 *   - portal and marketing (pnpm workspace, pnpm-lock.yaml): cyclonedx-npm only
 *     reads npm trees (its `npm ls` fails on a pnpm node_modules layout), so the
 *     documented pnpm-aware generator is used: `pnpm sbom --lockfile-only --prod`
 *     of the exact pinned pnpm release, fetched by `npm pack` and refused unless
 *     its tarball sha512 equals PNPM_SBOM_INTEGRITY.
 * `generate` stamps the committed lockfile's sha256 into metadata.properties
 * (brightpath:lockfile_sha256).
 *
 * `verify` fails when the SBOM is missing, is not CycloneDX 1.5, has zero
 * components, claims a lockfile digest different from the committed lockfile
 * (mirrors evaluateSbom in backend/src/common/deployment-artifact-identity.helper.ts),
 * or does not cover the surface's production closure in the committed lockfile
 * (scripts/sbom-lockfile-closure.mjs): a package every production install
 * contains but the SBOM omits fails SBOM_COMPONENT_MISSING, a component the
 * surface's lockfile graph cannot reach fails SBOM_COMPONENT_UNKNOWN.
 *
 * `all` generates and verifies an SBOM for EVERY deployable surface in
 * SURFACES (the Android/iOS surfaces join only when a native profile exists)
 * and writes <out-dir>/sbom-digests.json ({ surface: sha256 }) for the
 * BuildProvenanceRecord. One failing surface fails the run; it never shrinks
 * the set.
 *
 * `--selftest` (INV-VERIFY-001) runs verify against fixture lockfiles and SBOMs
 * in a temp dir (scripts/sbom-selftest.mjs; no network, no generator) and fails
 * unless every hostile case is rejected with its rule and the clean cases pass;
 * the gate runs it first. Wired as gate [79] in scripts/ci-local-gates.sh and in the
 * dependency-audit job of .github/workflows/security.yml.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { closureMismatch, npmProductionClosure, pnpmProductionClosure } from './sbom-lockfile-closure.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Exact pinned generator versions (O-80-6); changing one is a reviewed diff. */
export const CYCLONEDX_NPM_VERSION = '7.0.0';
export const PNPM_SBOM_VERSION = '11.29.0';
/** sha512 of https://registry.npmjs.org/pnpm/-/pnpm-11.29.0.tgz (registry dist.integrity). */
export const PNPM_SBOM_INTEGRITY = 'sha512-2RP5s3zV/meABS6Al3Ttq7e9z2mm5tm4/Ts4vAUvqKfYkbbCAaOPtQSgf/zi5ejCYu9U+49X22LyLTU6MLyKlg==';
export const LOCKFILE_PROPERTY = 'brightpath:lockfile_sha256';

/** Surface -> package directory, the committed lockfile it resolves from, and its generator. */
export const SURFACES = {
  backend: { dir: 'backend', lockfile: 'backend/package-lock.json', generator: 'cyclonedx-npm' },
  portal: { dir: 'apps/portal', lockfile: 'pnpm-lock.yaml', generator: 'pnpm', importer: 'apps/portal' },
  marketing: { dir: 'apps/marketing', lockfile: 'pnpm-lock.yaml', generator: 'pnpm', importer: 'apps/marketing' },
};

export const sha256File = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
export const sriSha512 = (buf) => `sha512-${createHash('sha512').update(buf).digest('base64')}`;

export function evaluateSbom(doc, lockfileDigest) {
  if (!doc) return { pass: false, rule: 'SBOM_MISSING' };
  if (doc.bomFormat !== 'CycloneDX' || doc.specVersion !== '1.5') return { pass: false, rule: 'SBOM_FORMAT' };
  const components = Array.isArray(doc.components) ? doc.components.length : 0;
  if (components <= 0) return { pass: false, rule: 'SBOM_EMPTY' };
  const props = Array.isArray(doc.metadata?.properties) ? doc.metadata.properties : [];
  const claimed = props.find((p) => p?.name === LOCKFILE_PROPERTY)?.value ?? null;
  if (claimed !== lockfileDigest) return { pass: false, rule: 'SBOM_LOCKFILE_MISMATCH' };
  return { pass: true, components };
}

function surfaceOf(name) {
  const s = SURFACES[name];
  if (!s) throw new Error(`unknown surface ${name}`);
  return s;
}

/** The surface's production closure { required, reachable } read from a lockfile (default: the committed one). */
export function surfaceClosure(name, lockfile = path.join(ROOT, surfaceOf(name).lockfile)) {
  const s = surfaceOf(name);
  const text = readFileSync(lockfile, 'utf8');
  return s.generator === 'pnpm' ? pnpmProductionClosure(text, s.importer) : npmProductionClosure(JSON.parse(text));
}

export const MIN_SURFACES = 3;

/** Fetch the pinned pnpm release and refuse it unless its tarball matches PNPM_SBOM_INTEGRITY. */
function pinnedPnpm(work) {
  const packDir = path.join(work, 'pnpm-pack');
  mkdirSync(packDir, { recursive: true });
  const r = spawnSync('npm', ['pack', `pnpm@${PNPM_SBOM_VERSION}`, '--pack-destination', packDir, '--json', '--silent'], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  if (r.status !== 0) return { error: `npm pack pnpm@${PNPM_SBOM_VERSION} exited ${r.status ?? r.signal}` };
  const tarball = path.join(packDir, `pnpm-${PNPM_SBOM_VERSION}.tgz`);
  if (!existsSync(tarball)) return { error: `npm pack produced no ${path.basename(tarball)}` };
  const actual = sriSha512(readFileSync(tarball));
  if (actual !== PNPM_SBOM_INTEGRITY) return { error: `GENERATOR_INTEGRITY pnpm@${PNPM_SBOM_VERSION} tarball is ${actual}, pinned ${PNPM_SBOM_INTEGRITY}` };
  const x = spawnSync('tar', ['-xzf', tarball, '-C', packDir], { stdio: ['ignore', 'inherit', 'inherit'] });
  const bin = path.join(packDir, 'package', 'bin', 'pnpm.mjs');
  if (x.status !== 0 || !existsSync(bin)) return { error: `could not unpack pnpm@${PNPM_SBOM_VERSION}` };
  return { bin };
}

function runGenerator(s, out, work) {
  if (s.generator === 'pnpm') {
    const pnpm = pinnedPnpm(work);
    if (pnpm.error) return pnpm.error;
    // --pm-on-fail=ignore: the workspace's packageManager (pnpm@9.15.4) would otherwise
    // make this release re-exec 9.15.4, which has no `sbom` command.
    const r = spawnSync(
      process.execPath,
      [pnpm.bin, '--pm-on-fail=ignore', 'sbom', '--sbom-format', 'cyclonedx', '--sbom-spec-version', '1.5', '--sbom-type', 'application',
        '--lockfile-only', '--prod', '--filter', `./${s.importer}`, '--out', path.resolve(out)],
      { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'] },
    );
    return r.status === 0 ? null : `generator pnpm@${PNPM_SBOM_VERSION} sbom exited ${r.status ?? r.signal}`;
  }
  // Stage only the manifest and the committed lockfile, so npm reads the lockfile
  // and nothing an install (npm or pnpm) left in backend/node_modules.
  const stage = path.join(work, 'npm-stage');
  mkdirSync(stage, { recursive: true });
  copyFileSync(path.join(ROOT, s.dir, 'package.json'), path.join(stage, 'package.json'));
  copyFileSync(path.join(ROOT, s.lockfile), path.join(stage, 'package-lock.json'));
  const r = spawnSync(
    'npx',
    ['--yes', `@cyclonedx/cyclonedx-npm@${CYCLONEDX_NPM_VERSION}`, '--package-lock-only', '--omit', 'dev', '--ignore-npm-errors',
      '--spec-version', '1.5', '--output-format', 'JSON', '--output-file', path.resolve(out)],
    { cwd: stage, stdio: ['ignore', 'inherit', 'inherit'] },
  );
  return r.status === 0 ? null : `generator exited ${r.status ?? r.signal}`;
}

function generate(name, out) {
  const s = surfaceOf(name);
  const lockfile = path.join(ROOT, s.lockfile);
  if (!existsSync(lockfile)) return { ok: false, message: `sbom: FAIL SBOM_LOCKFILE_MISSING ${name} ${s.lockfile}` };
  const work = mkdtempSync(path.join(tmpdir(), `bp-sbom-${name}-`));
  let failure;
  try {
    rmSync(out, { force: true });
    failure = runGenerator(s, out, work);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  if (failure || !existsSync(out)) return { ok: false, message: `sbom: FAIL ${failure ?? 'generator wrote no SBOM'} for ${name}` };
  let doc;
  try {
    doc = JSON.parse(readFileSync(out, 'utf8'));
  } catch {
    return { ok: false, message: `sbom: FAIL SBOM_FORMAT ${name} output is not JSON` };
  }
  doc.metadata = doc.metadata ?? {};
  doc.metadata.properties = [
    ...(Array.isArray(doc.metadata.properties) ? doc.metadata.properties : []).filter((p) => p?.name !== LOCKFILE_PROPERTY),
    { name: LOCKFILE_PROPERTY, value: sha256File(lockfile) },
  ];
  writeFileSync(out, `${JSON.stringify(doc, null, 2)}\n`);
  return { ok: true, message: `sbom: generated ${name} sha256=${sha256File(out)}` };
}

/** `lockfile` defaults to the committed one; only --selftest passes a fixture. */
export function verifySurface(name, file, lockfile = path.join(ROOT, surfaceOf(name).lockfile)) {
  const s = surfaceOf(name);
  if (!existsSync(lockfile)) return { ok: false, message: `sbom: FAIL SBOM_LOCKFILE_MISSING ${name} ${s.lockfile}` };
  let doc = null;
  try {
    doc = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  } catch {
    return { ok: false, message: `sbom: FAIL SBOM_FORMAT ${name}` };
  }
  const v = evaluateSbom(doc, sha256File(lockfile));
  if (!v.pass) return { ok: false, message: `sbom: FAIL ${v.rule} ${name}` };
  let closure;
  try {
    closure = surfaceClosure(name, lockfile);
  } catch (e) {
    return { ok: false, message: `sbom: FAIL SBOM_LOCKFILE_UNREADABLE ${name} ${e.message}` };
  }
  const gap = closureMismatch(doc, closure);
  if (gap) return { ok: false, message: `sbom: FAIL ${gap.rule} ${name} ${gap.detail}` };
  return {
    ok: true,
    digest: sha256File(file),
    message: `sbom: PASS ${name} components=${v.components} lockfile_closure=${closure.required.size}..${closure.reachable.size} sha256=${sha256File(file)}`,
  };
}

export function generateAll(outDir, surfaces = Object.keys(SURFACES)) {
  if (surfaces.length < MIN_SURFACES) return { ok: false, messages: [`sbom: FAIL only ${surfaces.length} surfaces (floor ${MIN_SURFACES})`] };
  mkdirSync(outDir, { recursive: true });
  const digests = {};
  const messages = [];
  let ok = true;
  for (const name of surfaces) {
    const file = path.join(outDir, `sbom-${name}.cdx.json`);
    const g = generate(name, file);
    messages.push(g.message);
    if (!g.ok) {
      ok = false;
      continue;
    }
    const v = verifySurface(name, file);
    messages.push(v.message);
    if (!v.ok) ok = false;
    else digests[name] = v.digest;
  }
  if (ok) writeFileSync(path.join(outDir, 'sbom-digests.json'), `${JSON.stringify(digests, null, 2)}\n`);
  return { ok, messages };
}

function report(result) {
  for (const m of result.messages ?? [result.message]) (result.ok ? console.log : console.error)(m);
  if (!result.ok) process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, name, file] = process.argv.slice(2);
  try {
    if (cmd === '--selftest') {
      const { selftest } = await import('./sbom-selftest.mjs');
      const failures = selftest({ verifySurface, generateAll, LOCKFILE_PROPERTY, sha256File });
      for (const f of failures) console.error(`sbom: SELFTEST FAIL ${f}`);
      if (failures.length) process.exit(1);
      console.log('sbom: selftest PASS (every hostile fixture rejected with its rule; clean npm and pnpm fixtures accepted)');
    } else if (cmd === 'generate' && name && file) report(generate(name, file));
    else if (cmd === 'verify' && name && file) report(verifySurface(name, file));
    else if (cmd === 'all' && name) report(generateAll(path.resolve(name)));
    else {
      console.error('usage: sbom.mjs generate|verify <surface> <file> | all <out-dir>');
      process.exit(2);
    }
  } catch (e) {
    console.error(`sbom: FAIL ${e.message}`);
    process.exit(1);
  }
}
