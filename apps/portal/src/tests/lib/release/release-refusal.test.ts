/**
 * INV-AUTHZ-034 — a release refusal is recognised in every shape the server can
 * produce it in, and only then; discovery's own refusal never signals itself.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  RELEASE_AUTHORITY_REFUSAL_CODE,
  RELEASE_DISCOVERY_PATH,
  dispatchReleaseRefusal,
  isReleaseAuthorityRefusal,
  isReleaseDiscoveryRequest,
  subscribeToReleaseRefusal,
} from '@/lib/release/release-refusal';

const refusal = (data: unknown, status = 503) => ({ response: { status, data } });
const CODE = RELEASE_AUTHORITY_REFUSAL_CODE;

describe('isReleaseAuthorityRefusal', () => {
  it.each([
    ['the global filter envelope', { success: false, error: { code: CODE, message: 'm' } }],
    ['a raw guard exception', { statusCode: 503, error: 'Service Unavailable', code: CODE }],
    ['a nested data code', { data: { code: CODE } }],
  ])('recognises %s', (_name, body) => {
    expect(isReleaseAuthorityRefusal(refusal(body))).toBe(true);
  });

  it('requires status 503 as well as the code', () => {
    expect(isReleaseAuthorityRefusal(refusal({ error: { code: CODE } }, 500))).toBe(false);
    expect(isReleaseAuthorityRefusal(refusal({ error: { code: CODE } }, 403))).toBe(false);
    expect(isReleaseAuthorityRefusal(refusal({ error: { code: CODE } }, 200))).toBe(false);
  });

  it('does not treat another 503 as a release refusal', () => {
    expect(isReleaseAuthorityRefusal(refusal({ error: { code: 'SERVICE_UNAVAILABLE' } }))).toBe(false);
    expect(isReleaseAuthorityRefusal(refusal({ code: 'MFA_REQUIRED' }))).toBe(false);
    expect(isReleaseAuthorityRefusal(refusal({}))).toBe(false);
    expect(isReleaseAuthorityRefusal(refusal(null))).toBe(false);
    expect(isReleaseAuthorityRefusal(refusal('RELEASE_AUTHORITY_UNAVAILABLE'))).toBe(false);
    expect(isReleaseAuthorityRefusal(refusal({ error: CODE }))).toBe(false);
  });

  it.each([null, undefined, 'RELEASE_AUTHORITY_UNAVAILABLE', 503, {}, { response: null }, new Error('x')])(
    'does not throw on the non-response value %j',
    (value) => {
      expect(isReleaseAuthorityRefusal(value)).toBe(false);
    },
  );
});

describe('isReleaseDiscoveryRequest', () => {
  it.each([
    [RELEASE_DISCOVERY_PATH, true],
    ['/release/discovery?limit=100', true],
    ['/api/v1/release/discovery', true],
    ['/release/discovery/', true],
    ['/release/discovery-other', false],
    ['/attendance/records', false],
    [undefined, false],
    [42, false],
  ])('classifies %j as %s', (url, expected) => {
    expect(isReleaseDiscoveryRequest(url)).toBe(expected);
  });
});

describe('the refusal signal', () => {
  it('notifies a subscriber until it unsubscribes', () => {
    const listener = vi.fn();
    const off = subscribeToReleaseRefusal(listener);
    dispatchReleaseRefusal();
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    dispatchReleaseRefusal();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
