import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DeploymentVerificationError,
  deploymentProvenanceProblem,
  provenanceRecordProblem,
  verifyVercelDeployment,
} from './verify-vercel-deployment.mjs';

const SHA = '0123456789abcdef0123456789abcdef01234567';
const TESTED = 'a'.repeat(64);
const REBUILT = 'b'.repeat(64);

/** BuildProvenanceRecord in the shape scripts/build-provenance.mjs writes. */
function provenanceRecord(overrides = {}) {
  return {
    source_commit: SHA,
    tree_hash: 'c'.repeat(40),
    catalogue_digest: 'd'.repeat(64),
    ancestry: { branch: 'main', is_ancestor: true },
    lockfile_digests: { 'pnpm-lock.yaml': 'e'.repeat(64) },
    toolchain: { node: 'v22.0.0', pnpm: '10.0.0' },
    generated_client_digests: { 'backend/openapi.json': 'f'.repeat(64) },
    configuration_digest: '1'.repeat(64),
    artifact_digests: { backend: TESTED },
    sbom_digests: { backend: '2'.repeat(64) },
    ...overrides,
  };
}

/** Every call verifies the exact tested artifact unless a case overrides it. */
function verify(options) {
  return verifyVercelDeployment({
    provenance: provenanceRecord(),
    servedArtifactDigest: TESTED,
    ...options,
  });
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function envelope(data) {
  return {
    success: true,
    data,
    meta: { timestamp: '2026-09-04T00:00:00.000Z' },
  };
}

function healthyFetch(overrides = {}) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith('/api/v1/health')) {
      return jsonResponse(envelope({ status: overrides.liveness ?? 'ok' }));
    }
    return jsonResponse(envelope({
      status: overrides.status ?? 'healthy',
      provider: overrides.provider ?? 'vercel',
      version: overrides.version ?? SHA,
      checks: overrides.checks ?? {
        database: { status: 'up' },
        cache: { status: 'up' },
        artifact: { status: 'up' },
      },
    }));
  };
  return { fetchImpl, calls };
}

test('accepts a healthy Vercel deployment bound to the approved SHA', async () => {
  const { fetchImpl, calls } = healthyFetch();
  const result = await verify({ expectedSha: SHA, fetchImpl });
  assert.equal(result.status, 'verified');
  assert.equal(result.observed_sha, SHA);
  assert.equal(result.artifact_digest, TESTED);
  assert.equal(result.provenance.branch, 'main');
  assert.deepEqual(
    calls.map((entry) => new URL(entry.url).pathname),
    ['/api/v1/health', '/api/v1/health/detailed'],
  );
  assert.ok(calls.every((entry) => entry.options.redirect === 'error'));
});

test('rejects a missing, abbreviated, or non-hex approved SHA', async () => {
  for (const expectedSha of [undefined, 'abc123', 'z'.repeat(40)]) {
    await assert.rejects(
      verify({
        expectedSha,
        fetchImpl: healthyFetch().fetchImpl,
      }),
      DeploymentVerificationError,
    );
  }
});

test('rejects a healthy response from the wrong artifact', async () => {
  const { fetchImpl } = healthyFetch({ version: 'f'.repeat(40) });
  await assert.rejects(
    verify({ expectedSha: SHA, fetchImpl }),
    /does not match approved SHA/,
  );
});

test('rejects wrong provider, degraded state, and every required down check', async () => {
  for (const overrides of [
    { provider: 'local' },
    { status: 'degraded' },
    {
      checks: {
        database: { status: 'down' },
        cache: { status: 'up' },
        artifact: { status: 'up' },
      },
    },
    {
      checks: {
        database: { status: 'up' },
        cache: { status: 'up' },
      },
    },
  ]) {
    await assert.rejects(
      verify({
        expectedSha: SHA,
        fetchImpl: healthyFetch(overrides).fetchImpl,
      }),
      DeploymentVerificationError,
    );
  }
});

test('rejects liveness failure and non-2xx readiness', async () => {
  await assert.rejects(
    verify({
      expectedSha: SHA,
      fetchImpl: healthyFetch({ liveness: 'down' }).fetchImpl,
    }),
    /liveness endpoint did not report ok/,
  );

  let calls = 0;
  await assert.rejects(
    verify({
      expectedSha: SHA,
      fetchImpl: async () => {
        calls += 1;
        return calls === 1
          ? jsonResponse(envelope({ status: 'ok' }))
          : jsonResponse(envelope({ status: 'degraded' }), 503);
      },
    }),
    /readiness endpoint returned HTTP 503/,
  );
});

test('rejects raw health data without the canonical response envelope', async () => {
  await assert.rejects(
    verify({
      expectedSha: SHA,
      fetchImpl: async () => jsonResponse({ status: 'ok' }),
    }),
    /canonical success envelope/,
  );
});

test('rejects non-JSON, oversized, malformed UTF-8, and malformed JSON', async () => {
  const invalid = [
    new Response('ok', { headers: { 'content-type': 'text/plain' } }),
    new Response(new Uint8Array(64 * 1024 + 1), {
      headers: { 'content-type': 'application/json' },
    }),
    new Response(Uint8Array.from([0xff]), {
      headers: { 'content-type': 'application/json' },
    }),
    new Response('{', { headers: { 'content-type': 'application/json' } }),
  ];
  for (const response of invalid) {
    await assert.rejects(
      verify({
        expectedSha: SHA,
        fetchImpl: async () => response.clone(),
      }),
      DeploymentVerificationError,
    );
  }
});

test('rejects unsafe origins and invalid timeouts before network access', async () => {
  for (const baseUrl of [
    'http://example.com',
    'https://user:pass@example.com',
    'https://example.com?token=secret',
  ]) {
    await assert.rejects(
      verify({
        expectedSha: SHA,
        baseUrl,
        fetchImpl: healthyFetch().fetchImpl,
      }),
      DeploymentVerificationError,
    );
  }
  await assert.rejects(
    verify({
      expectedSha: SHA,
      timeoutMs: 0,
      fetchImpl: healthyFetch().fetchImpl,
    }),
    /timeout/,
  );
});

test('rejects a rebuilt artifact whose served digest is not the tested artifact', async () => {
  // Same commit, same file names, different bytes: the SHA check alone passes.
  const { fetchImpl, calls } = healthyFetch();
  await assert.rejects(
    verify({ expectedSha: SHA, servedArtifactDigest: REBUILT, fetchImpl }),
    /provenance rejected: ARTIFACT_DIGEST_MISMATCH/,
  );
  // Rejected only after activation was observed (post-activation check).
  assert.equal(calls.length, 2);
  // The exact tested artifact is accepted.
  const accepted = await verify({ expectedSha: SHA, fetchImpl: healthyFetch().fetchImpl });
  assert.equal(accepted.artifact_digest, TESTED);
});

test('rejects a wrong-branch or ancestry-unproven provenance record before network access', async () => {
  for (const [ancestry, reason] of [
    [{ branch: 'feature/rebuild', is_ancestor: true }, /BRANCH_NOT_PROTECTED/],
    [{ branch: 'release/x', is_ancestor: true }, /BRANCH_NOT_PROTECTED/],
    [{ branch: 'main', is_ancestor: false }, /ANCESTRY_UNPROVEN/],
    [{ branch: 'dev' }, /ANCESTRY_UNPROVEN/],
  ]) {
    const { fetchImpl, calls } = healthyFetch();
    await assert.rejects(
      verify({ expectedSha: SHA, provenance: provenanceRecord({ ancestry }), fetchImpl }),
      reason,
    );
    assert.equal(calls.length, 0);
  }
});

test('rejects a missing, incomplete, other-commit or other-surface provenance record', async () => {
  const cases = [
    [undefined, /RECORD_INCOMPLETE/],
    [provenanceRecord({ tree_hash: 'abc' }), /RECORD_INCOMPLETE/],
    [provenanceRecord({ lockfile_digests: {} }), /RECORD_INCOMPLETE/],
    [provenanceRecord({ artifact_digests: { backend: 'not-a-digest' } }), /RECORD_INCOMPLETE/],
    [provenanceRecord({ source_commit: '9'.repeat(40) }), /SOURCE_COMMIT_MISMATCH/],
    [provenanceRecord({ artifact_digests: { portal: TESTED } }), /SURFACE_NOT_RECORDED/],
  ];
  for (const [provenance, reason] of cases) {
    await assert.rejects(
      verify({ expectedSha: SHA, provenance, fetchImpl: healthyFetch().fetchImpl }),
      reason,
    );
  }
  await assert.rejects(
    verify({ expectedSha: SHA, surface: 'desktop', fetchImpl: healthyFetch().fetchImpl }),
    /SURFACE_NOT_RECORDED/,
  );
});

test('rejects an unmeasured or malformed served artifact digest', async () => {
  for (const servedArtifactDigest of [undefined, '', 'A'.repeat(63), 'z'.repeat(64)]) {
    await assert.rejects(
      verify({ expectedSha: SHA, servedArtifactDigest, fetchImpl: healthyFetch().fetchImpl }),
      DeploymentVerificationError,
    );
  }
});

test('mirrors the deployment-artifact-identity helper rejection vocabulary', () => {
  const record = provenanceRecord();
  assert.equal(provenanceRecordProblem(record, 'backend', SHA), null);
  const deployed = (o = {}) => ({
    surface: 'backend', healthy: true, artifact_digest: TESTED,
    tree_hash: record.tree_hash, catalogue_digest: record.catalogue_digest, ...o,
  });
  assert.equal(deploymentProvenanceProblem(record, deployed()), null);
  assert.equal(deploymentProvenanceProblem(record, deployed({ healthy: false })), 'RECORD_INCOMPLETE');
  assert.equal(deploymentProvenanceProblem(record, deployed({ artifact_digest: REBUILT })), 'ARTIFACT_DIGEST_MISMATCH');
  assert.equal(deploymentProvenanceProblem(record, deployed({ tree_hash: '0'.repeat(40) })), 'TREE_HASH_MISMATCH');
  assert.equal(deploymentProvenanceProblem(record, deployed({ catalogue_digest: '0'.repeat(64) })), 'CATALOGUE_DIGEST_MISMATCH');
  assert.equal(deploymentProvenanceProblem(record, deployed({ surface: 'portal' })), 'SURFACE_NOT_RECORDED');
});
