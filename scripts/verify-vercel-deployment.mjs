#!/usr/bin/env node

const DEFAULT_BASE_URL = 'https://brightpath-backend-delta.vercel.app';
const SHA_PATTERN = /^[0-9a-f]{40}$/i;
const MAX_RESPONSE_BYTES = 64 * 1024;

export class DeploymentVerificationError extends Error {}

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
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10_000,
}) {
  const approvedSha = assertExactSha(expectedSha);
  const origin = normalizeBaseUrl(baseUrl);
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

  return {
    status: 'verified',
    provider: 'vercel',
    approved_sha: approvedSha,
    observed_sha: String(readiness.version).toLowerCase(),
    base_url: origin.origin,
    checks: ['database', 'cache', 'artifact'],
  };
}

function parseCli(argv) {
  const values = { baseUrl: DEFAULT_BASE_URL };
  for (let index = 0; index < argv.length; index += 1) {
    const option = argv[index];
    if (option === '--expected-sha') values.expectedSha = argv[++index];
    else if (option === '--base-url') values.baseUrl = argv[++index];
    else if (option === '--timeout-ms') values.timeoutMs = Number(argv[++index]);
    else throw new DeploymentVerificationError(`unknown option: ${option}`);
  }
  return values;
}

const invokedDirectly =
  process.argv[1] &&
  import.meta.url === new URL(`file://${process.argv[1]}`).href;

if (invokedDirectly) {
  try {
    const result = await verifyVercelDeployment(parseCli(process.argv.slice(2)));
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`FAIL: ${message}\n`);
    process.exitCode = 1;
  }
}
