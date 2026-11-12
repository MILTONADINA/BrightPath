#!/usr/bin/env node
/**
 * Feature 80 FR-022 / O-80-6: CycloneDX 1.5 JSON SBOM per deployable surface.
 *
 *   node scripts/sbom.mjs generate <surface> <out.json>
 *   node scripts/sbom.mjs verify   <surface> <sbom.json>
 *   node scripts/sbom.mjs all      <out-dir>
 *
 * `generate` runs the exact pinned @cyclonedx/cyclonedx-npm against the
 * surface's package directory and stamps the committed lockfile's sha256 into
 * metadata.properties (brightpath:lockfile_sha256). `verify` fails when the
 * SBOM is missing, is not CycloneDX 1.5, has zero components, or claims a
 * lockfile digest different from the committed lockfile. Mirrors evaluateSbom
 * in backend/src/common/deployment-artifact-identity.helper.ts.
 *
 * `all` generates and verifies an SBOM for EVERY deployable surface in
 * SURFACES (the Android/iOS surfaces join only when a native profile exists)
 * and writes <out-dir>/sbom-digests.json ({ surface: sha256 }) for the
 * BuildProvenanceRecord. One failing surface fails the run; it never shrinks
 * the set. Wired as gate [76] in scripts/ci-local-gates.sh and in the
 * dependency-audit job of .github/workflows/security.yml.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Exact pinned generator version (O-80-6); changing it is a reviewed diff. */
export const CYCLONEDX_NPM_VERSION = '7.0.0';
export const LOCKFILE_PROPERTY = 'brightpath:lockfile_sha256';

/** Surface -> package directory and the committed lockfile it resolves from. */
export const SURFACES = {
  backend: { dir: 'backend', lockfile: 'backend/package-lock.json' },
  portal: { dir: 'apps/portal', lockfile: 'pnpm-lock.yaml' },
  marketing: { dir: 'apps/marketing', lockfile: 'pnpm-lock.yaml' },
};

export const sha256File = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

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

export const MIN_SURFACES = 3;

function generate(name, out) {
  const s = surfaceOf(name);
  const lockfile = path.join(ROOT, s.lockfile);
  if (!existsSync(lockfile)) return { ok: false, message: `sbom: FAIL SBOM_LOCKFILE_MISSING ${name} ${s.lockfile}` };
  const r = spawnSync(
    'npx',
    ['--yes', `@cyclonedx/cyclonedx-npm@${CYCLONEDX_NPM_VERSION}`, '--spec-version', '1.5', '--output-format', 'JSON', '--output-file', path.resolve(out)],
    { cwd: path.join(ROOT, s.dir), stdio: ['ignore', 'inherit', 'inherit'] },
  );
  if (r.status !== 0 || !existsSync(out)) return { ok: false, message: `sbom: FAIL generator exited ${r.status ?? r.signal} for ${name}` };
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

export function verifySurface(name, file) {
  const s = surfaceOf(name);
  const lockfile = path.join(ROOT, s.lockfile);
  if (!existsSync(lockfile)) return { ok: false, message: `sbom: FAIL SBOM_LOCKFILE_MISSING ${name} ${s.lockfile}` };
  let doc = null;
  try {
    doc = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  } catch {
    return { ok: false, message: `sbom: FAIL SBOM_FORMAT ${name}` };
  }
  const v = evaluateSbom(doc, sha256File(lockfile));
  if (!v.pass) return { ok: false, message: `sbom: FAIL ${v.rule} ${name}` };
  return { ok: true, digest: sha256File(file), message: `sbom: PASS ${name} components=${v.components} sha256=${sha256File(file)}` };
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
    if (cmd === 'generate' && name && file) report(generate(name, file));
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
