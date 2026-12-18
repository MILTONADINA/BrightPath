#!/usr/bin/env node
/**
 * Post-activation deployment verification (feature 80 FR-014 / US-80.4).
 *
 * After Vercel activates a deployment this checks liveness and readiness,
 * that the served commit is the approved SHA, AND that the served artifact is
 * the exact tested artifact named by the BuildProvenanceRecord written by
 * scripts/build-provenance.mjs: the record must be complete, carry a
 * protected-branch ancestry receipt (ADR-004), be bound to the approved
 * commit, and its per-surface artifact digest must equal the served digest.
 * A rebuilt artifact (same file names, different bytes) or a wrong-branch
 * artifact is rejected even when the SHA matches.
 *
 * The provenance rules mirror backend/src/common/deployment-artifact-identity.helper.ts
 * (provenanceRecordComplete / verifyArtifactProvenance / verifyDeployment);
 * the TypeScript helper is not imported into this .mjs. Rejection reasons use
 * the same vocabulary.
 *
 *   node scripts/verify-vercel-deployment.mjs --expected-sha <40-hex> \
 *        --provenance provenance.json [--surface backend] \
 *        --served-artifact <artifact-dir|sha256> [--base-url https://...]
 */

import { assertOwnerHostedTarget } from './hosted-project-owner-guard.mjs';

const DEFAULT_BASE_URL = 'https://brightpath-backend-delta.vercel.app';
const SHA_PATTERN = /^[0-9a-f]{40}$/i;
const MAX_RESPONSE_BYTES = 64 * 1024;
const SHA256_HEX = /^[0-9a-f]{64}$/;
const GIT_OBJECT = /^[0-9a-f]{40}$/;

/** Mirrors SURFACES and PROTECTED_BRANCHES of deployment-artifact-identity.helper.ts. */
export const SURFACES = Object.freeze(['backend', 'portal', 'marketing', 'android', 'ios']);
export const PROTECTED_BRANCHES = Object.freeze(['main', 'dev']);

export class DeploymentVerificationError extends Error {}

const isPlainObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const digestMapOk = (m) =>
  isPlainObject(m) &&
  Object.keys(m).length > 0 &&
  Object.values(m).every((d) => typeof d === 'string' && SHA256_HEX.test(d));

/** Mirror of provenanceRecordComplete: a missing or malformed identity field proves nothing. */
export function provenanceRecordComplete(r) {
  return (
    isPlainObject(r) &&
    GIT_OBJECT.test(String(r.source_commit ?? '')) &&
    GIT_OBJECT.test(String(r.tree_hash ?? '')) &&
    SHA256_HEX.test(String(r.catalogue_digest ?? '')) &&
    SHA256_HEX.test(String(r.configuration_digest ?? '')) &&
    digestMapOk(r.lockfile_digests) &&
    digestMapOk(r.generated_client_digests) &&
    isPlainObject(r.toolchain) &&
    Object.keys(r.toolchain).length > 0 &&
    digestMapOk(r.artifact_digests) &&
    isPlainObject(r.ancestry)
  );
}

/**
 * Pre-activation refusals of the record itself: null when the record may be
 * used to judge a served artifact. Mirrors the first rules of
 * verifyArtifactProvenance, plus the binding to the approved commit.
 */
export function provenanceRecordProblem(record, surface, approvedSha) {
  if (!provenanceRecordComplete(record)) return 'RECORD_INCOMPLETE';
  if (!PROTECTED_BRANCHES.includes(record.ancestry.branch)) return 'BRANCH_NOT_PROTECTED';
  if (record.ancestry.is_ancestor !== true) return 'ANCESTRY_UNPROVEN';
  if (record.source_commit !== approvedSha) return 'SOURCE_COMMIT_MISMATCH';
  if (!SURFACES.includes(surface)) return 'SURFACE_NOT_RECORDED';
  if (!record.artifact_digests[surface]) return 'SURFACE_NOT_RECORDED';
  return null;
}

/**
 * Mirror of verifyDeployment: the served identity must equal the record.
 * `deployed` = { surface, healthy, artifact_digest, tree_hash, catalogue_digest };
 * tree/catalogue are compared only when known (null = not reported); the
 * commit binding is already enforced by provenanceRecordProblem.
 */
export function deploymentProvenanceProblem(record, deployed) {
  if (!deployed?.healthy || !deployed.artifact_digest) return 'RECORD_INCOMPLETE';
  if (!SHA256_HEX.test(deployed.artifact_digest)) return 'RECORD_INCOMPLETE';
  if (deployed.tree_hash != null && deployed.tree_hash !== record.tree_hash)
    return 'TREE_HASH_MISMATCH';
  if (deployed.catalogue_digest != null && deployed.catalogue_digest !== record.catalogue_digest)
    return 'CATALOGUE_DIGEST_MISMATCH';
  const tested = record.artifact_digests[deployed.surface];
  if (!tested) return 'SURFACE_NOT_RECORDED';
  if (tested !== deployed.artifact_digest) return 'ARTIFACT_DIGEST_MISMATCH';
  return null;
}

function normalizeDigest(value) {
  if (value === undefined || value === null || value === '') return null;
  const digest = String(value).trim().toLowerCase();
  if (!SHA256_HEX.test(digest)) {
    throw new DeploymentVerificationError(
      'served artifact digest must be exactly 64 lowercase hexadecimal characters',
    );
  }
  return digest;
}

function assertExactSha(value) {
  const sha = String(value ?? '').trim().toLowerCase();
  if (!SHA_PATTERN.test(sha)) {
    throw new DeploymentVerificationError(
      'expected deployment SHA must be exactly 40 hexadecimal characters',
    );
  }
  return sha;
}

function normalizeBaseUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new DeploymentVerificationError('base URL is invalid');
  }
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new DeploymentVerificationError(
      'base URL must be an HTTPS origin without credentials, query, or fragment',
    );
  }
  url.pathname = '/';
  return url;
}

async function readBoundedJson(response, label) {
  if (!response.ok) {
    throw new DeploymentVerificationError(
      `${label} returned HTTP ${response.status}`,
    );
  }
  const contentType = response.headers.get('content-type') ?? '';
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    throw new DeploymentVerificationError(`${label} did not return JSON`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > MAX_RESPONSE_BYTES) {
    throw new DeploymentVerificationError(
      `${label} exceeded ${MAX_RESPONSE_BYTES} response bytes`,
    );
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new DeploymentVerificationError(`${label} returned malformed JSON`);
  }
}

function unwrapSuccessEnvelope(value, label) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    value.success !== true ||
    !value.data ||
    typeof value.data !== 'object' ||
    Array.isArray(value.data) ||
    !value.meta ||
    typeof value.meta !== 'object' ||
    typeof value.meta.timestamp !== 'string'
  ) {
    throw new DeploymentVerificationError(
      `${label} did not return the canonical success envelope`,
    );
  }
  return value.data;
}

async function boundedFetch(fetchImpl, url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  timer.unref?.();
  try {
    return await fetchImpl(url, {
      headers: { accept: 'application/json' },
      redirect: 'error',
      signal: controller.signal,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'request failed';
    throw new DeploymentVerificationError(`request failed: ${detail}`);
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyVercelDeployment({
  expectedSha,
  provenance,
  surface = 'backend',
  servedArtifactDigest,
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10_000,
}) {
  const approvedSha = assertExactSha(expectedSha);
  const origin = normalizeBaseUrl(baseUrl);
  // FR-014: no provenance record, no verification. Refused before network access.
  const recordProblem = provenanceRecordProblem(provenance, surface, approvedSha);
  if (recordProblem) {
    throw new DeploymentVerificationError(`provenance rejected: ${recordProblem}`);
  }
  // The served digest is measured by the caller from the activated
  // deployment's files (--served-artifact); the readiness endpoint reports
  // no artifact digest, so it is never trusted to self-report one.
  const measuredDigest = normalizeDigest(servedArtifactDigest);
  if (!measuredDigest) {
    throw new DeploymentVerificationError(
      'provenance rejected: SERVED_DIGEST_UNREPORTED (no served artifact digest to compare)',
    );
  }
  if (typeof fetchImpl !== 'function') {
    throw new DeploymentVerificationError('a Fetch-compatible client is required');
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60_000) {
    throw new DeploymentVerificationError(
      'timeout must be an integer from 1 through 60000 milliseconds',
    );
  }

  const livenessUrl = new URL('/api/v1/health', origin);
  const readinessUrl = new URL('/api/v1/health/detailed', origin);
  const liveness = unwrapSuccessEnvelope(
    await readBoundedJson(
      await boundedFetch(fetchImpl, livenessUrl, timeoutMs),
      'liveness endpoint',
    ),
    'liveness endpoint',
  );
  if (liveness?.status !== 'ok') {
    throw new DeploymentVerificationError('liveness endpoint did not report ok');
  }

  const readiness = unwrapSuccessEnvelope(
    await readBoundedJson(
      await boundedFetch(fetchImpl, readinessUrl, timeoutMs),
      'readiness endpoint',
    ),
    'readiness endpoint',
  );
  if (readiness?.provider !== 'vercel') {
    throw new DeploymentVerificationError(
      'readiness endpoint did not identify Vercel as the provider',
    );
  }
  if (String(readiness?.version ?? '').toLowerCase() !== approvedSha) {
    throw new DeploymentVerificationError(
      `deployed artifact does not match approved SHA ${approvedSha}`,
    );
  }
  if (readiness?.status !== 'healthy') {
    throw new DeploymentVerificationError(
      'readiness endpoint did not report healthy',
    );
  }
  for (const check of ['database', 'cache', 'artifact']) {
    if (readiness?.checks?.[check]?.status !== 'up') {
      throw new DeploymentVerificationError(
        `readiness check ${check} did not report up`,
      );
    }
  }

  // Post-activation: the served artifact must be the exact tested artifact.
  const served = { artifact_digest: measuredDigest, tree_hash: null, catalogue_digest: null };
  const deploymentProblem = deploymentProvenanceProblem(provenance, {
    surface,
    healthy: true,
    ...served,
  });
  if (deploymentProblem) {
    throw new DeploymentVerificationError(`provenance rejected: ${deploymentProblem}`);
  }

  return {
    status: 'verified',
    provider: 'vercel',
    approved_sha: approvedSha,
    observed_sha: String(readiness.version).toLowerCase(),
    base_url: origin.origin,
    checks: ['database', 'cache', 'artifact'],
    surface,
    artifact_digest: served.artifact_digest,
    provenance: {
      branch: provenance.ancestry.branch,
      tree_hash: provenance.tree_hash,
      catalogue_digest: provenance.catalogue_digest,
    },
  };
}

async function parseCli(argv) {
  const values = { baseUrl: DEFAULT_BASE_URL };
  let provenancePath;
  let servedArtifact;
  for (let index = 0; index < argv.length; index += 1) {
    const option = argv[index];
    if (option === '--expected-sha') values.expectedSha = argv[++index];
    else if (option === '--base-url') values.baseUrl = argv[++index];
    else if (option === '--timeout-ms') values.timeoutMs = Number(argv[++index]);
    else if (option === '--provenance') provenancePath = argv[++index];
    else if (option === '--surface') values.surface = argv[++index];
    else if (option === '--served-artifact') servedArtifact = argv[++index];
    else throw new DeploymentVerificationError(`unknown option: ${option}`);
  }
  if (!provenancePath) {
    throw new DeploymentVerificationError(
      '--provenance <BuildProvenanceRecord file> is required (FR-014)',
    );
  }
  const { readFileSync } = await import('node:fs');
  try {
    values.provenance = JSON.parse(readFileSync(provenancePath, 'utf8'));
  } catch {
    throw new DeploymentVerificationError('provenance record is unreadable or malformed JSON');
  }
  if (servedArtifact) {
    if (SHA256_HEX.test(servedArtifact)) values.servedArtifactDigest = servedArtifact;
    else {
      // Same digest algorithm as the record (sorted path + file sha256 pairs).
      const { artifactDigest } = await import('./build-provenance.mjs');
      const path = await import('node:path');
      try {
        values.servedArtifactDigest = artifactDigest(path.resolve(servedArtifact));
      } catch {
        throw new DeploymentVerificationError('served artifact directory is unreadable or empty');
      }
    }
  }
  return values;
}

const invokedDirectly =
  process.argv[1] &&
  import.meta.url === new URL(`file://${process.argv[1]}`).href;

if (invokedDirectly) {
  try {
    const targetIndex = process.argv.lastIndexOf('--base-url');
    assertOwnerHostedTarget(targetIndex < 0 ? DEFAULT_BASE_URL : process.argv[targetIndex + 1]);
    const result = await verifyVercelDeployment(await parseCli(process.argv.slice(2)));
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`FAIL: ${message}\n`);
    process.exitCode = error.exitCode ?? 1;
  }
}
