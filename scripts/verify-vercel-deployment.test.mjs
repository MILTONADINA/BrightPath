import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DeploymentVerificationError,
  verifyVercelDeployment,
} from './verify-vercel-deployment.mjs';

const SHA = '0123456789abcdef0123456789abcdef01234567';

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
  const result = await verifyVercelDeployment({ expectedSha: SHA, fetchImpl });
  assert.equal(result.status, 'verified');
  assert.equal(result.observed_sha, SHA);
  assert.deepEqual(
    calls.map((entry) => new URL(entry.url).pathname),
    ['/api/v1/health', '/api/v1/health/detailed'],
  );
  assert.ok(calls.every((entry) => entry.options.redirect === 'error'));
});

test('rejects a missing, abbreviated, or non-hex approved SHA', async () => {
  for (const expectedSha of [undefined, 'abc123', 'z'.repeat(40)]) {
    await assert.rejects(
      verifyVercelDeployment({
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
    verifyVercelDeployment({ expectedSha: SHA, fetchImpl }),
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
      verifyVercelDeployment({
        expectedSha: SHA,
        fetchImpl: healthyFetch(overrides).fetchImpl,
      }),
      DeploymentVerificationError,
    );
  }
});

test('rejects liveness failure and non-2xx readiness', async () => {
  await assert.rejects(
    verifyVercelDeployment({
      expectedSha: SHA,
      fetchImpl: healthyFetch({ liveness: 'down' }).fetchImpl,
    }),
    /liveness endpoint did not report ok/,
  );

  let calls = 0;
  await assert.rejects(
    verifyVercelDeployment({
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
    verifyVercelDeployment({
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
      verifyVercelDeployment({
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
      verifyVercelDeployment({
        expectedSha: SHA,
        baseUrl,
        fetchImpl: healthyFetch().fetchImpl,
      }),
      DeploymentVerificationError,
    );
  }
  await assert.rejects(
    verifyVercelDeployment({
      expectedSha: SHA,
      timeoutMs: 0,
      fetchImpl: healthyFetch().fetchImpl,
    }),
    /timeout/,
  );
});
