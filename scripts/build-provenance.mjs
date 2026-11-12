#!/usr/bin/env node
/**
 * Feature 80 FR-013 / FR-014 / US-80.4: BuildProvenanceRecord.
 *
 *   node scripts/build-provenance.mjs record --branch dev --out provenance.json \
 *        --artifact portal=apps/portal/dist [--sbom portal=sbom-portal.json]...
 *   node scripts/build-provenance.mjs verify provenance.json <surface> <artifact-dir-or-digest>
 *
 * Evidence identity is the git tree hash plus the operation-catalogue digest
 * (J-C18). An artifact digest is the sha256 over the sorted (path, sha256)
 * list of every file in the artifact, so a rebuild that changes any byte gets
 * a different digest even with identical file names. `record` refuses a
 * branch that is not protected or a HEAD that is not its ancestor (ADR-004),
 * a record with zero artifacts, and an artifact surface without an SBOM digest
 * (FR-022: the SBOM digest is part of the record). Mirrors
 * backend/src/common/deployment-artifact-identity.helper.ts.
 *
 * Wired as gate [77] in scripts/ci-local-gates.sh (rule proofs only: `record`
 * refuses a non-protected branch by design) and in the dependency-audit job of
 * .github/workflows/security.yml, which records and verifies on main.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PROTECTED_BRANCHES = ['main', 'dev'];
const LOCKFILES = ['pnpm-lock.yaml', 'backend/package-lock.json', 'apps/flutter/pubspec.lock'];
const GENERATED = ['backend/openapi.json', 'packages/dart-sdk/pubspec.yaml', 'packages/shared/package.json'];
const CONFIG = ['vercel.json', 'backend/vercel.json', 'apps/portal/vercel.json', 'apps/marketing/vercel.json'];
const CATALOGUE = 'backend/operation-catalogue.json';

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const git = (...args) => {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args[0]} failed`);
  return r.stdout.trim();
};

function files(dir, base = dir, out = []) {
  for (const e of readdirSync(dir).sort()) {
    const full = path.join(dir, e);
    if (statSync(full).isDirectory()) files(full, base, out);
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

/** Digest over sorted (relative path, file sha256) pairs; empty artifacts are refused. */
export function artifactDigest(dir) {
  const list = files(dir);
  if (list.length === 0) throw new Error(`empty artifact ${dir}`);
  const lines = list.map((rel) => `${rel}\0${sha256(readFileSync(path.join(dir, rel)))}`);
  return sha256(lines.join('\n'));
}

function digestMap(paths) {
  const out = {};
  for (const p of paths) if (existsSync(path.join(ROOT, p))) out[p] = sha256(readFileSync(path.join(ROOT, p)));
  return out;
}

function pairs(args, flag) {
  const out = {};
  args.forEach((a, i) => {
    if (args[i - 1] !== flag) return;
    const [k, v] = a.split('=');
    if (k && v) out[k] = v;
  });
  return out;
}

/** Pre-git refusals for `record`; null when the request may proceed. */
export function recordProblem(branch, artifactPairs, sbomPairs) {
  if (!PROTECTED_BRANCHES.includes(branch)) return `branch ${branch} is not protected`;
  const surfaces = Object.keys(artifactPairs ?? {});
  if (surfaces.length === 0) return 'NO_ARTIFACTS: a provenance record must bind at least one artifact';
  const unsbommed = surfaces.filter((s) => !(sbomPairs ?? {})[s]);
  if (unsbommed.length) return `SBOM_NOT_RECORDED for ${unsbommed.join(',')}`;
  return null;
}

function record(args) {
  const branch = args.includes('--branch') ? args[args.indexOf('--branch') + 1] : undefined;
  const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : undefined;
  if (!out) throw new Error('--out <file> is required');
  const refused = recordProblem(branch, pairs(args, '--artifact'), pairs(args, '--sbom'));
  if (refused) throw new Error(refused);
  const commit = git('rev-parse', 'HEAD');
  const isAncestor = spawnSync('git', ['merge-base', '--is-ancestor', commit, `origin/${branch}`], { cwd: ROOT }).status === 0;
  if (!isAncestor) throw new Error(`HEAD is not an ancestor of origin/${branch}`);
  const artifacts = {};
  for (const [surface, dir] of Object.entries(pairs(args, '--artifact'))) artifacts[surface] = artifactDigest(path.resolve(dir));
  const sboms = {};
  for (const [surface, file] of Object.entries(pairs(args, '--sbom'))) sboms[surface] = sha256(readFileSync(file));
  const rec = {
    source_commit: commit,
    tree_hash: git('rev-parse', 'HEAD^{tree}'),
    catalogue_digest: sha256(readFileSync(path.join(ROOT, CATALOGUE))),
    ancestry: { branch, is_ancestor: isAncestor },
    lockfile_digests: digestMap(LOCKFILES),
    toolchain: { node: process.version, pnpm: spawnSync('pnpm', ['--version'], { encoding: 'utf8' }).stdout?.trim() || 'absent' },
    generated_client_digests: digestMap(GENERATED),
    configuration_digest: sha256(JSON.stringify(digestMap(CONFIG))),
    artifact_digests: artifacts,
    sbom_digests: sboms,
  };
  writeFileSync(out, `${JSON.stringify(rec, null, 2)}\n`);
  console.log(`provenance: recorded tree=${rec.tree_hash} surfaces=${Object.keys(artifacts).join(',')}`);
}

export function verifyCandidate(rec, surface, digest) {
  if (!PROTECTED_BRANCHES.includes(rec?.ancestry?.branch) || rec?.ancestry?.is_ancestor !== true) return 'ANCESTRY_UNPROVEN';
  const tested = rec.artifact_digests?.[surface];
  if (!tested) return 'SURFACE_NOT_RECORDED';
  if (tested !== digest) return 'ARTIFACT_DIGEST_MISMATCH';
  return null;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, ...rest] = process.argv.slice(2);
  try {
    if (cmd === 'record') record(rest);
    else if (cmd === 'verify') {
      const [file, surface, target] = rest;
      const rec = JSON.parse(readFileSync(file, 'utf8'));
      const digest = /^[0-9a-f]{64}$/.test(target) ? target : artifactDigest(path.resolve(target));
      const problem = verifyCandidate(rec, surface, digest);
      if (problem) throw new Error(problem);
      console.log(`provenance: PASS ${surface} ${digest}`);
    } else throw new Error('usage: build-provenance.mjs record|verify ...');
  } catch (e) {
    console.error(`provenance: FAIL ${e.message}`);
    process.exit(1);
  }
}
