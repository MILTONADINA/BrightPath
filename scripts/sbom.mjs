#!/usr/bin/env node
/**
 * Feature 80 FR-022 / O-80-6: CycloneDX 1.5 JSON SBOM per deployable surface.
 *
 *   node scripts/sbom.mjs generate <surface> <out.json>
 *   node scripts/sbom.mjs verify   <surface> <sbom.json>
 *
 * `generate` runs the exact pinned @cyclonedx/cyclonedx-npm against the
 * surface's package directory and stamps the committed lockfile's sha256 into
 * metadata.properties (brightpath:lockfile_sha256). `verify` fails when the
 * SBOM is missing, is not CycloneDX 1.5, has zero components, or claims a
 * lockfile digest different from the committed lockfile. Mirrors evaluateSbom
 * in backend/src/common/deployment-artifact-identity.helper.ts.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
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

function generate(name, out) {
  const s = surfaceOf(name);
  const r = spawnSync(
    'npx',
    ['--yes', `@cyclonedx/cyclonedx-npm@${CYCLONEDX_NPM_VERSION}`, '--spec-version', '1.5', '--output-format', 'JSON', '--output-file', path.resolve(out)],
    { cwd: path.join(ROOT, s.dir), stdio: ['ignore', 'inherit', 'inherit'] },
  );
  if (r.status !== 0) {
    console.error(`sbom: FAIL generator exited ${r.status}`);
    process.exit(1);
  }
  const doc = JSON.parse(readFileSync(out, 'utf8'));
  doc.metadata = doc.metadata ?? {};
  doc.metadata.properties = [
    ...(Array.isArray(doc.metadata.properties) ? doc.metadata.properties : []).filter((p) => p?.name !== LOCKFILE_PROPERTY),
    { name: LOCKFILE_PROPERTY, value: sha256File(path.join(ROOT, s.lockfile)) },
  ];
  writeFileSync(out, `${JSON.stringify(doc, null, 2)}\n`);
  console.log(`sbom: generated ${name} sha256=${sha256File(out)}`);
}

function verify(name, file) {
  const s = surfaceOf(name);
  const doc = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  const v = evaluateSbom(doc, sha256File(path.join(ROOT, s.lockfile)));
  if (!v.pass) {
    console.error(`sbom: FAIL ${v.rule} ${name}`);
    process.exit(1);
  }
  console.log(`sbom: PASS ${name} components=${v.components} sha256=${sha256File(file)}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, name, file] = process.argv.slice(2);
  if (cmd === 'generate' && name && file) generate(name, file);
  else if (cmd === 'verify' && name && file) verify(name, file);
  else {
    console.error('usage: sbom.mjs generate|verify <surface> <file>');
    process.exit(2);
  }
}
