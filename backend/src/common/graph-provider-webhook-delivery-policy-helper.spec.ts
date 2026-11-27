import {
  WEBHOOK_RETRY_POLICY,
  buildEventBody,
  buildSignedHeaders,
  canonicalJson,
  classifyAttempt,
  inboundCallbackSeparation,
  isLeaseExpired,
  isNonPublicAddress,
  minimizePayload,
  nextAttemptAt,
  normalizeIpv4Literal,
  reclaimLease,
  secretSpacesDisjoint,
  verifyWebhookSignature,
  vetDestinationUrl,
  vetResolvedAddresses,
  attemptPrecondition,
} from './graph-provider-webhook-delivery-policy-helper';
import { PROVIDER_SANDBOX_CASES } from '../queues/provider-sandbox-case.helper';

const SECRET = `bpwhsec_${Buffer.alloc(32, 7).toString('base64')}`;
const ROTATED = `bpwhsec_${Buffer.alloc(32, 9).toString('base64')}`;
const T = 1_800_000_000;

describe('providerWebhookDeliveryPolicy', () => {
  it('BP-BLUEPRINT-0459-AC-001 Rebinding to a metadata address at dispatch is denied and redirects are not followed', () => {
    const url = 'https://hooks.example.org/in';
    const atRegistration = vetResolvedAddresses(url, [
      { address: '93.184.216.34' },
    ]);
    expect(atRegistration).toEqual(
      expect.objectContaining({ allow: true, vettedAddress: '93.184.216.34' }),
    );
    const atDispatch = vetResolvedAddresses(
      url,
      [{ address: '169.254.169.254' }],
      true,
    );
    expect(atDispatch).toEqual({ allow: false, reason: 'rebinding' });
    const mixed = vetResolvedAddresses(
      url,
      [{ address: '93.184.216.34' }, { address: '10.0.0.5' }],
      true,
    );
    expect(mixed.allow).toBe(false);
    expect(classifyAttempt({ kind: 'response', status: 302 })).toBe('STOP');
    expect(classifyAttempt({ kind: 'response', status: 307 })).toBe('STOP');
  });

  it('BP-BLUEPRINT-0460-AC-001 Expired lease and rotated key keep one event identity and use the current destination', () => {
    const now = new Date(T * 1000);
    const state = {
      deliveryId: 'del-1',
      eventId: 'evt-1',
      leaseOwner: 'w1',
      leaseExpiresAt: new Date(now.getTime() - 1),
    };
    expect(isLeaseExpired(state, now)).toBe(true);
    const reclaimed = reclaimLease(state, 'w2', now, 60_000);
    expect(reclaimed).toEqual(
      expect.objectContaining({
        deliveryId: 'del-1',
        eventId: 'evt-1',
        leaseOwner: 'w2',
      }),
    );
    expect(
      reclaimLease(
        { ...state, leaseExpiresAt: new Date(now.getTime() + 1000) },
        'w3',
        now,
        60_000,
      ),
    ).toBeNull();
    const body = buildEventBody({
      eventId: 'evt-1',
      eventType: 'x.y',
      schemaVersion: '1',
      occurredAt: now.toISOString(),
      data: {},
    });
    const headers = buildSignedHeaders('evt-1', T, body, [ROTATED, SECRET]);
    expect(headers['webhook-id']).toBe('evt-1');
    expect(verifyWebhookSignature(ROTATED, headers, body, T)).toBe(true);
    expect(verifyWebhookSignature(SECRET, headers, body, T)).toBe(true);
    expect(
      attemptPrecondition({
        subscriptionStatus: 'REVOKED',
        featureAdmitted: true,
      }),
    ).toEqual({ proceed: false, reason: 'revoked' });
  });

  it('BP-BLUEPRINT-0461-AC-001 A tenant webhook signature cannot authenticate an inbound settlement callback', () => {
    const headers = buildSignedHeaders('evt-1', T, '{}', [SECRET]);
    expect(inboundCallbackSeparation(headers)).toEqual({
      accept: false,
      reason: 'tenant_webhook_signature_presented',
    });
    expect(
      inboundCallbackSeparation({ 'X-BrightPath-Signature': 'sha256=abc' })
        .accept,
    ).toBe(false);
    expect(
      inboundCallbackSeparation({ 'stripe-signature': 't=1,v1=abc' }).accept,
    ).toBe(true);
    expect(secretSpacesDisjoint(['provider-secret'], [SECRET])).toBe(true);
    expect(secretSpacesDisjoint([SECRET], [SECRET])).toBe(false);
  });

  it('BP-BLUEPRINT-0462-AC-001 Sandbox substitution, ordering, replay, quota and revocation cases are recorded', () => {
    const ids = PROVIDER_SANDBOX_CASES.map((c) => c.id);
    for (const required of [
      'wrong_account',
      'wrong_environment',
      'callback_before_request',
      'replay',
      'quota_exhaustion',
      'subscription_revocation',
    ]) {
      expect(ids).toContain(required);
    }
    for (const c of PROVIDER_SANDBOX_CASES)
      expect(c.run().outcome).toBe(c.expected);
  });

  describe('address vetting', () => {
    it.each([
      ['2130706433', '127.0.0.1'],
      ['0x7f000001', '127.0.0.1'],
      ['0177.0.0.1', '127.0.0.1'],
      ['127.1', '127.0.0.1'],
      ['0xa9.0xfe.0xa9.0xfe', '169.254.169.254'],
      ['example.org', null],
    ])('normalises %s', (input, expected) => {
      expect(normalizeIpv4Literal(input)).toBe(expected);
    });

    it.each([
      '0.0.0.0',
      '::ffff:127.0.0.1',
      '::ffff:a9fe:a9fe',
      'fe80::1',
      '100.64.0.1',
      '224.0.0.1',
      'fd00::1',
    ])('treats %s as non-public', (addr) =>
      expect(isNonPublicAddress(addr)).toBe(true),
    );

    it('refuses http, credentials and numeric loopback literals', () => {
      expect(vetDestinationUrl('http://example.org')).toEqual({
        ok: false,
        reason: 'not_https',
      });
      expect(vetDestinationUrl('https://u:p@example.org')).toEqual({
        ok: false,
        reason: 'malformed',
      });
      expect(vetDestinationUrl('https://2130706433/')).toEqual({
        ok: false,
        reason: 'non_public_address',
      });
      expect(vetResolvedAddresses('https://h.example.org', [])).toEqual({
        allow: false,
        reason: 'unresolved',
      });
    });
  });

  describe('envelope and retry', () => {
    it('signs canonical bytes and rejects stale timestamps and edits', () => {
      expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe(
        '{"a":{"c":3,"d":2},"b":1}',
      );
      const headers = buildSignedHeaders('e', T, '{"a":1}', [SECRET]);
      expect(verifyWebhookSignature(SECRET, headers, '{"a":1}', T + 299)).toBe(
        true,
      );
      expect(verifyWebhookSignature(SECRET, headers, '{"a":1}', T + 301)).toBe(
        false,
      );
      expect(verifyWebhookSignature(SECRET, headers, '{"a":2}', T)).toBe(false);
      expect(minimizePayload({ keep: 1, drop: 2 }, ['keep'])).toEqual({
        keep: 1,
      });
    });

    it('classifies status codes per the published semantics', () => {
      expect(classifyAttempt({ kind: 'response', status: 204 })).toBe(
        'DELIVERED',
      );
      expect(classifyAttempt({ kind: 'response', status: 400 })).toBe('STOP');
      expect(classifyAttempt({ kind: 'response', status: 408 })).toBe('RETRY');
      expect(classifyAttempt({ kind: 'response', status: 429 })).toBe('RETRY');
      expect(classifyAttempt({ kind: 'response', status: 503 })).toBe('RETRY');
      expect(classifyAttempt({ kind: 'timeout' })).toBe('INDETERMINATE');
      expect(classifyAttempt({ kind: 'connection_error' })).toBe('RETRY');
    });

    it('bounds backoff at 24 h and stops after the last attempt', () => {
      const now = new Date(0);
      const late = nextAttemptAt(
        WEBHOOK_RETRY_POLICY.maxAttempts - 1,
        now,
        () => 0.999999,
      );
      expect(late!.getTime()).toBeLessThanOrEqual(
        WEBHOOK_RETRY_POLICY.maxDelayMs,
      );
      expect(nextAttemptAt(WEBHOOK_RETRY_POLICY.maxAttempts, now)).toBeNull();
    });
  });
});
