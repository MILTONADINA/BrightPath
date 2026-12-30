import {
  canonicalSignedBytes,
  constantTimeEqual,
  decodeSvixSecret,
  verifyProviderCallback,
} from './provider-callback-verifier.helper';
import {
  candidate,
  contractFor,
  fixtureKey,
  PAYMENT_OP,
  RESEND_OP,
  signPayment,
  signResend,
  TENANT_B,
} from './provider-callback.spec-helper';

const NOW = 1_800_000_000_000;
const TS = NOW / 1000;
const BODY = '{"type":"email.delivered","created_at":"2026-11-10"}';

describe('FR-002 raw-byte verification with non-revealing denial', () => {
  const resend = contractFor(RESEND_OP);
  const payment = contractFor(PAYMENT_OP);

  it('FR-002 accepts the genuine raw bytes and routes to the server-held mapping', () => {
    const route = candidate();
    const req = signResend(route.keys[0].secret, BODY, { ts: TS });
    const verdict = verifyProviderCallback({
      contract: resend,
      rawBody: req.rawBody,
      headers: req.headers,
      candidates: [route],
      nowMs: NOW,
    });
    expect(verdict.ok).toBe(true);
    if (verdict.ok) {
      expect(verdict.route.tenantId).toBe(route.tenantId);
      expect(verdict.rawBodySha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('FR-002 denies a body re-serialised by a proxy (parsed JSON equal, bytes differ)', () => {
    const route = candidate();
    const req = signResend(route.keys[0].secret, BODY, { ts: TS });
    const reserialised = Buffer.from(JSON.stringify(JSON.parse(BODY), null, 1));
    const verdict = verifyProviderCallback({
      contract: resend,
      rawBody: reserialised,
      headers: req.headers,
      candidates: [route],
      nowMs: NOW,
    });
    expect(verdict).toEqual({ ok: false, reason: 'signature' });
  });

  it('FR-002 denies a parsed object instead of raw bytes', () => {
    const route = candidate();
    const req = signResend(route.keys[0].secret, BODY, { ts: TS });
    expect(
      verifyProviderCallback({
        contract: resend,
        rawBody: JSON.parse(BODY),
        headers: req.headers,
        candidates: [route],
        nowMs: NOW,
      }).ok,
    ).toBe(false);
  });

  it('FR-002 denies wrong key, wrong account, wrong environment and invalid replay', () => {
    const route = candidate();
    const secret = route.keys[0].secret;
    const wrongKey = signPayment(fixtureKey().secret, BODY, { ts: TS });
    const wrongAccount = signPayment(secret, BODY, {
      ts: TS,
      account: 'acct_other',
    });
    const wrongEnv = signPayment(secret, BODY, {
      ts: TS,
      environment: 'sandbox',
    });
    const stale = signPayment(secret, BODY, {
      ts: TS - payment.replayWindowSeconds - 1,
    });
    const results = [wrongKey, wrongAccount, wrongEnv, stale].map((req) =>
      verifyProviderCallback({
        contract: payment,
        rawBody: req.rawBody,
        headers: req.headers,
        candidates: [route],
        nowMs: NOW,
      }),
    );
    expect(results.map((r) => r.ok)).toEqual([false, false, false, false]);
    expect(results.map((r) => (r.ok ? '' : r.reason))).toEqual([
      'signature',
      'routing',
      'routing',
      'replay_window',
    ]);
  });

  it('FR-002 denies a key belonging to another environment of the same account', () => {
    const sandbox = candidate({ environment: 'sandbox' });
    const production = candidate({ keys: [fixtureKey()] });
    const req = signPayment(sandbox.keys[0].secret, BODY, {
      ts: TS,
      environment: 'production',
    });
    const verdict = verifyProviderCallback({
      contract: payment,
      rawBody: req.rawBody,
      headers: req.headers,
      candidates: [sandbox, production],
      nowMs: NOW,
    });
    expect(verdict).toEqual({ ok: false, reason: 'signature' });
  });

  it('FR-002 denies ambiguous routing when two mappings share a key', () => {
    const shared = fixtureKey();
    const a = candidate({ keys: [shared] });
    const b = candidate({
      tenantId: TENANT_B,
      providerAccountRef: 'acct_b',
      keys: [shared],
    });
    const req = signResend(shared.secret, BODY, { ts: TS });
    expect(
      verifyProviderCallback({
        contract: resend,
        rawBody: req.rawBody,
        headers: req.headers,
        candidates: [a, b],
        nowMs: NOW,
      }),
    ).toEqual({ ok: false, reason: 'ambiguous_routing' });
  });

  it('FR-002 enforces strict header formats and payload bounds', () => {
    const route = candidate();
    const req = signResend(route.keys[0].secret, BODY, { ts: TS });
    const bad = (
      headers: Record<string, string | string[]>,
      rawBody: Buffer = req.rawBody,
    ) =>
      verifyProviderCallback({
        contract: resend,
        rawBody,
        headers,
        candidates: [route],
        nowMs: NOW,
      });
    expect(bad({ ...req.headers, 'svix-signature': 'v1,short' })).toEqual({
      ok: false,
      reason: 'header_format',
    });
    expect(bad({ ...req.headers, 'svix-id': ['a', 'b'] })).toEqual({
      ok: false,
      reason: 'header_format',
    });
    expect(bad({ ...req.headers, 'svix-timestamp': 'abc' })).toEqual({
      ok: false,
      reason: 'header_format',
    });
    expect(bad(req.headers, Buffer.alloc(resend.payloadMaxBytes + 1))).toEqual({
      ok: false,
      reason: 'payload_bounds',
    });
    expect(bad(req.headers, Buffer.alloc(0))).toEqual({
      ok: false,
      reason: 'payload_bounds',
    });
  });

  it('FR-002 accepts the overlapping previous key during rotation', () => {
    const previous = fixtureKey('k0');
    const route = candidate({ keys: [fixtureKey('k1'), previous] });
    const req = signResend(previous.secret, BODY, { ts: TS });
    const verdict = verifyProviderCallback({
      contract: resend,
      rawBody: req.rawBody,
      headers: req.headers,
      candidates: [route],
      nowMs: NOW,
    });
    expect(verdict.ok && verdict.keyId).toBe('k0');
  });

  it('FR-002 compares in constant time only equal-length non-empty digests', () => {
    expect(constantTimeEqual(Buffer.from('ab'), Buffer.from('ab'))).toBe(true);
    expect(constantTimeEqual(Buffer.from('ab'), Buffer.from('abc'))).toBe(
      false,
    );
    expect(constantTimeEqual(Buffer.alloc(0), Buffer.alloc(0))).toBe(false);
  });

  it('FR-002 builds signed bytes from the contract tokens and refuses missing headers', () => {
    expect(
      canonicalSignedBytes(
        resend,
        { 'svix-id': 'i', 'svix-timestamp': '1' },
        Buffer.from('b'),
      )?.toString(),
    ).toBe('i.1.b');
    expect(canonicalSignedBytes(resend, {}, Buffer.from('b'))).toBeNull();
  });

  it('FR-002 denies too many signatures, a bad fixture signature, a bad account and a bad environment', () => {
    const route = candidate();
    const tooMany = Array.from(
      { length: 9 },
      () => 'v1,' + 'A'.repeat(43) + '=',
    ).join(' ');
    const base = signResend(route.keys[0].secret, BODY, { ts: TS });
    expect(
      verifyProviderCallback({
        contract: resend,
        rawBody: base.rawBody,
        headers: { ...base.headers, 'svix-signature': tooMany },
        candidates: [route],
        nowMs: NOW,
      }),
    ).toEqual({ ok: false, reason: 'header_format' });

    const pay = signPayment(route.keys[0].secret, BODY, { ts: TS });
    expect(
      verifyProviderCallback({
        contract: payment,
        rawBody: pay.rawBody,
        headers: { ...pay.headers, 'x-bp-signature': 'v1=zz' },
        candidates: [route],
        nowMs: NOW,
      }),
    ).toEqual({ ok: false, reason: 'header_format' });
    expect(
      verifyProviderCallback({
        contract: payment,
        rawBody: pay.rawBody,
        headers: { ...pay.headers, 'x-bp-account': 'bad account' },
        candidates: [route],
        nowMs: NOW,
      }),
    ).toEqual({ ok: false, reason: 'routing' });
    expect(
      verifyProviderCallback({
        contract: payment,
        rawBody: pay.rawBody,
        headers: { ...pay.headers, 'x-bp-environment': 'staging' },
        candidates: [route],
        nowMs: NOW,
      }),
    ).toEqual({ ok: false, reason: 'routing' });
  });

  it('FR-002 denies a missing key id, a canonical header that is absent, and a key id that is not the presented key', () => {
    const route = candidate({
      keys: [fixtureKey('k1'), fixtureKey('k2')],
    });
    const pay = signPayment(route.keys[1].secret, BODY, {
      ts: TS,
      keyId: 'k2',
    });
    const { 'x-bp-key-id': _drop, ...noKey } = pay.headers;
    expect(
      verifyProviderCallback({
        contract: payment,
        rawBody: pay.rawBody,
        headers: noKey,
        candidates: [route],
        nowMs: NOW,
      }),
    ).toEqual({ ok: false, reason: 'header_format' });

    const missingCanon = {
      ...payment,
      canonicalBytes: [...payment.canonicalBytes, 'header:x-bp-extra'],
    };
    expect(
      verifyProviderCallback({
        contract: missingCanon,
        rawBody: pay.rawBody,
        headers: pay.headers,
        candidates: [route],
        nowMs: NOW,
      }),
    ).toEqual({ ok: false, reason: 'header_format' });

    const verdict = verifyProviderCallback({
      contract: payment,
      rawBody: pay.rawBody,
      headers: pay.headers,
      candidates: [route],
      nowMs: NOW,
    });
    expect(verdict.ok).toBe(true);
    if (verdict.ok) expect(verdict.keyId).toBe('k2');
  });

  it('FR-002 decodes only well-formed svix secrets', () => {
    expect(
      decodeSvixSecret(`whsec_${Buffer.alloc(24, 1).toString('base64')}`)
        ?.length,
    ).toBe(24);
    expect(decodeSvixSecret('plain')).toBeNull();
    expect(
      decodeSvixSecret(`whsec_${Buffer.alloc(4).toString('base64')}`),
    ).toBeNull();
  });
});
