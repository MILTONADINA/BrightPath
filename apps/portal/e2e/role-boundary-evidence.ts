import assert from 'node:assert/strict';
import type { PortalAnswer } from './portal-client-bff';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function record(value: unknown): Record<string, unknown> {
  assert.ok(isRecord(value), 'expected a backend object');
  return value;
}

export function boundaryBody(value: unknown): Record<string, unknown> {
  const body = record(value);
  return body.success === true && 'data' in body ? record(body.data) : body;
}

/** A route redirect, network failure, bad CSRF, disabled operation or validation
 * error cannot substitute for the operation's contractual backend refusal.
 * PLATFORM issue deliberately expects the tenant/platform purpose guard: its
 * live-operator and null-tenant checks run before the grant service.
 */
export async function requireBackendRefusalWithoutChange(
  read: () => Promise<unknown>,
  attempt: () => Promise<PortalAnswer>,
  expectedCode?: string,
): Promise<void> {
  const before = await read();
  const answer = await attempt();
  const after = await read();
  assert.equal(answer.status, 403, 'the backend must refuse this role with HTTP 403');
  const body = boundaryBody(answer.json);
  const error = 'error' in body ? record(body.error) : body;
  if (expectedCode) assert.equal(error.code, expectedCode, 'expected the operation authorization boundary');
  else {
    assert.ok(typeof error.code === 'string', 'expected the canonical backend refusal envelope');
    assert.ok(!/CSRF|MFA|ELEVATION|RELEASE|VALIDATION/.test(error.code), 'a ceremony/configuration refusal is not a role refusal');
  }
  assert.deepEqual(after, before, 'the refused operation must not change authoritative state');
}
