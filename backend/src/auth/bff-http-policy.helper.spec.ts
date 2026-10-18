import { createHmac } from 'node:crypto';
import type { Request } from 'express';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import {
  BFF_COOKIE,
  BFF_PRIVATE_HEADERS,
  BffHttpPolicy,
} from './bff-http-policy.helper';

const origin = 'https://portal.brightpath.example';
const keys = [
  {
    id: 'k1',
    handleKey: Buffer.alloc(32, 17),
    encryptionKey: Buffer.alloc(32, 29),
  },
];
const crypto = new BffSessionCrypto('k1', keys);
const policy = new BffHttpPolicy(origin, 3600, crypto);
const handle = crypto.createHandle().handle;
const otherHandle = crypto.createHandle().handle;
function request(
  method = 'POST',
  overrides: Record<string, string | undefined> = {},
): Pick<Request, 'method' | 'headers' | 'rawHeaders'> {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries({
    cookie: `${BFF_COOKIE}=${handle}`,
    origin,
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    'sec-fetch-dest': 'empty',
    'x-bp-csrf': policy.csrfToken(handle),
    ...overrides,
  }))
    if (value !== undefined) headers[key] = value;
  return { method, headers, rawHeaders: Object.entries(headers).flat() };
}

describe('ADR-005 ordinary BFF HTTP policy', () => {
  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
    'admits valid %s without exposing credentials',
    (method) => {
      const req = request(method);
      expect(policy.sessionHandle(req)).toBe(handle);
      expect(() => policy.assertRequest(req, handle)).not.toThrow();
      expect(policy.csrfToken(handle)).not.toContain(handle);
      expect(policy.csrfToken(handle)).not.toBe(crypto.digestHandle(handle));
    },
  );

  it.each(['GET', 'HEAD'])(
    'admits same-origin %s without Origin or CSRF',
    (method) => {
      expect(() =>
        policy.assertRequest(
          request(method, { origin: undefined, 'x-bp-csrf': undefined }),
          handle,
        ),
      ).not.toThrow();
    },
  );

  it('admits same-origin fetch mode and unrelated cookies', () => {
    const req = request('POST', {
      cookie: `theme=dark; ${BFF_COOKIE}=${handle}; locale=fr`,
      'sec-fetch-mode': 'same-origin',
    });
    expect(() => policy.assertRequest(req, handle)).not.toThrow();
  });

  it.each([
    undefined,
    '',
    'null',
    'https://evil.example',
    `${origin}.evil.example`,
    `${origin}/`,
    origin.toUpperCase(),
    'http://portal.brightpath.example',
    `${origin}:443`,
    `${origin}, https://evil.example`,
  ])('rejects missing or nonexact unsafe Origin %s', (value) => {
    expect(() =>
      policy.assertRequest(request('POST', { origin: value }), handle),
    ).toThrow('Web session request refused');
  });

  it('rejects wrong Origin on reads too', () => {
    expect(() =>
      policy.assertRequest(request('GET', { origin: 'null' }), handle),
    ).toThrow();
  });

  it.each([
    ['sec-fetch-site', undefined],
    ['sec-fetch-site', 'same-site'],
    ['sec-fetch-site', 'cross-site'],
    ['sec-fetch-site', 'none'],
    ['sec-fetch-mode', undefined],
    ['sec-fetch-mode', 'navigate'],
    ['sec-fetch-mode', 'no-cors'],
    ['sec-fetch-dest', undefined],
    ['sec-fetch-dest', 'document'],
    ['sec-fetch-dest', 'image'],
  ])('rejects metadata %s=%s even on reads', (name, value) => {
    expect(() =>
      policy.assertRequest(request('GET', { [name!]: value }), handle),
    ).toThrow();
  });

  it.each([
    undefined,
    '',
    'A'.repeat(43),
    'A'.repeat(44),
    '%00',
    ' A'.repeat(22),
    policy.csrfToken(otherHandle),
  ])('rejects missing/malformed/wrong-session CSRF %s', (value) => {
    expect(() =>
      policy.assertRequest(request('POST', { 'x-bp-csrf': value }), handle),
    ).toThrow();
  });

  it('rejects another origin/key and accepts an independent instance', () => {
    const elsewhere = new BffHttpPolicy('https://other.example', 3600, crypto);
    const otherKey = new BffSessionCrypto('k1', [
      { ...keys[0], handleKey: Buffer.alloc(32, 33) },
    ]);
    for (const token of [
      elsewhere.csrfToken(handle),
      otherKey.csrfToken(handle, origin),
    ]) {
      expect(() =>
        policy.assertRequest(request('POST', { 'x-bp-csrf': token }), handle),
      ).toThrow();
    }
    const independent = new BffHttpPolicy(
      origin,
      3600,
      new BffSessionCrypto('k1', keys),
    );
    expect(() => independent.assertRequest(request(), handle)).not.toThrow();
    // Independent primitive/tuple, not the production helper called twice.
    expect(policy.csrfToken(handle)).toBe(
      createHmac('sha256', keys[0].handleKey)
        .update(JSON.stringify(['brightpath-bff-csrf-v1', origin, handle]))
        .digest('base64url'),
    );
  });

  it('supports retained old keys but fails when the key is retired', () => {
    const key2 = {
      id: 'k2',
      handleKey: Buffer.alloc(32, 44),
      encryptionKey: Buffer.alloc(32, 55),
    };
    const overlap = new BffHttpPolicy(
      origin,
      3600,
      new BffSessionCrypto('k2', [...keys, key2]),
    );
    expect(() => overlap.assertRequest(request(), handle)).not.toThrow();
    const retired = new BffHttpPolicy(
      origin,
      3600,
      new BffSessionCrypto('k2', [key2]),
    );
    expect(() => retired.assertRequest(request(), handle)).toThrow();
  });

  it('bounds CSRF derivation and rejects malformed handles without leaking input', () => {
    for (const value of ['', 'x'.repeat(2049)]) {
      expect(() => crypto.csrfToken(handle, value)).toThrow(
        'BFF credential custody refused',
      );
    }
    expect(() => policy.csrfToken('secret-malformed-handle')).toThrow(
      'Web session request refused',
    );
    expect(
      () =>
        new BffHttpPolicy(`https://${'a'.repeat(2050)}.example`, 3600, crypto),
    ).toThrow('Invalid BFF HTTP policy');
  });

  it.each([
    `${BFF_COOKIE}=${handle}; ${BFF_COOKIE}=${handle}`,
    `${BFF_COOKIE}=${handle}; ${BFF_COOKIE}=${otherHandle}`,
    `${BFF_COOKIE}=`,
    BFF_COOKIE,
    `${BFF_COOKIE}="${handle}"`,
    `${BFF_COOKIE} =${handle}`,
    `${BFF_COOKIE}=${encodeURIComponent(handle).replace('.', '%2E')}`,
    `${BFF_COOKIE}=${handle}=`,
    `${BFF_COOKIE}=${'a'.repeat(9000)}`,
  ])('rejects ambiguous or malformed cookie %#', (cookie) => {
    expect(() => policy.sessionHandle(request('GET', { cookie }))).toThrow(
      'Web session request refused',
    );
  });

  it.each(['', 'Bearer native-token', 'Basic ambiguous'])(
    'rejects cookie plus Authorization %s',
    (authorization) => {
      expect(() =>
        policy.sessionHandle(request('GET', { authorization })),
      ).toThrow();
    },
  );

  it.each([
    'cookie',
    'authorization',
    'origin',
    'sec-fetch-site',
    'sec-fetch-mode',
    'sec-fetch-dest',
    'x-bp-csrf',
  ])('rejects duplicate raw %s headers even if Node collapsed them', (name) => {
    const req = request();
    req.rawHeaders.push(name, 'x', name.toUpperCase(), 'y');
    expect(() => policy.sessionHandle(req)).toThrow();
  });

  it('requires coherent single-valued raw and parsed headers', () => {
    const req = request();
    req.headers.origin = [origin];
    expect(() => policy.sessionHandle(req)).toThrow();
    const missingRaw = request();
    missingRaw.rawHeaders = [];
    expect(() => policy.sessionHandle(missingRaw)).toThrow();
    const oddRaw = request();
    oddRaw.rawHeaders.push('origin');
    expect(() => policy.sessionHandle(oddRaw)).toThrow();
  });

  it('does not use Host or forwarded headers to admit an unconfigured origin', () => {
    expect(() =>
      policy.assertRequest(
        request('POST', {
          origin: 'https://evil.example',
          host: 'evil.example',
          'x-forwarded-host': 'evil.example',
          'x-forwarded-proto': 'https',
          referer: `${origin}/`,
        }),
        handle,
      ),
    ).toThrow();
  });

  it('returns null only for absent portal credentials and preserves native intake', () => {
    expect(
      policy.sessionHandle(
        request('GET', {
          cookie: undefined,
          authorization: 'Bearer native-token',
        }),
      ),
    ).toBeNull();
    expect(
      policy.sessionHandle(request('GET', { cookie: 'theme=dark' })),
    ).toBeNull();
    expect(() => policy.assertRequest(request(), otherHandle)).toThrow();
    expect(() => policy.assertRequest(request('OPTIONS'), handle)).toThrow();
  });

  it.each([
    'http://portal.example',
    `${origin}/`,
    `${origin}/path`,
    `${origin}?x=1`,
    `${origin}#x`,
    'https://user:secret@portal.example',
    'https://*.example',
    'null',
    '',
  ])('rejects ambiguous or insecure configuration %#', (value) => {
    expect(() => new BffHttpPolicy(value, 3600, crypto)).toThrow(
      'Invalid BFF HTTP policy',
    );
  });

  it.each([0, -1, 0.5, NaN, Infinity, 2147483648])(
    'rejects unbounded lifetime %s',
    (value) => {
      expect(() => new BffHttpPolicy(origin, value, crypto)).toThrow();
    },
  );

  it('issues and clears only a bounded Secure host-only HttpOnly cookie', () => {
    const now = new Date('2026-09-06T12:00:00Z');
    expect(
      policy.sessionCookie(handle, new Date('2026-09-06T12:30:00Z'), now),
    ).toBe(
      `${BFF_COOKIE}=${handle}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=1800; Expires=Sun, 06 Sep 2026 12:30:00 GMT`,
    );
    expect(policy.clearCookie()).toBe(
      `${BFF_COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
    );
    for (const date of [
      new Date(NaN),
      now,
      new Date(now.getTime() + 3601000),
    ]) {
      expect(() => policy.sessionCookie(handle, date, now)).toThrow();
    }
    expect(() =>
      policy.sessionCookie('bad\r\nSet-Cookie: x', now, now),
    ).toThrow();
    expect(BFF_PRIVATE_HEADERS).toEqual({
      'Cache-Control': 'private, no-store',
      'CDN-Cache-Control': 'no-store',
      'Vercel-CDN-Cache-Control': 'no-store',
      Pragma: 'no-cache',
    });
    expect(Object.isFrozen(BFF_PRIVATE_HEADERS)).toBe(true);
  });
});
