import { createSign, generateKeyPairSync } from 'node:crypto';
import { sign, type SignOptions } from 'jsonwebtoken';
import { UnauthorizedException } from '@nestjs/common';
import {
  supabaseTokenSettings,
  verifySupabaseToken,
  verifyBffProviderToken,
} from './supabase-token-verification.helper';
import {
  SupabaseJwksCache,
  JWKS_MAX_BYTES,
  JWKS_REFRESH_INTERVAL_MS,
  JWKS_TIMEOUT_MS,
  JWKS_TTL_MS,
} from './supabase-jwks.helper';

const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = {
  ...pair.publicKey.export({ format: 'jwk' }),
  kid: 'key-1',
  alg: 'ES256',
  use: 'sig',
};
const secret = 'unit-test-legacy-secret';
const url = 'https://unit.supabase.co';
const issuer = `${url}/auth/v1`;
const claims = {
  sub: 'user-1',
  role: 'authenticated',
  session_id: 'session-1',
};
const options: SignOptions = {
  audience: 'authenticated',
  issuer,
  expiresIn: 300,
};
const esToken = (kid = 'key-1', overrides: SignOptions = {}) =>
  sign(claims, pair.privateKey, {
    ...options,
    algorithm: 'ES256',
    keyid: kid,
    ...overrides,
  });
const response = (keys: unknown[]) => new Response(JSON.stringify({ keys }));

describe('shared Supabase verification', () => {
  const previous = { ...process.env };
  const fetchMock = jest.fn<typeof fetch>();
  let settings: ReturnType<typeof supabaseTokenSettings>;
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-10-18T12:00:00Z') });
    process.env.SUPABASE_URL = url;
    process.env.SUPABASE_JWT_SECRET = secret;
    // F4: the legacy HS256 secret is admitted only by this explicit opt-in.
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    fetchMock
      .mockReset()
      .mockImplementation(() => Promise.resolve(response([jwk])));
    jest.spyOn(globalThis, 'fetch').mockImplementation(fetchMock);
    settings = {
      ...supabaseTokenSettings(),
      jwks: new SupabaseJwksCache(issuer),
    };
  });
  afterEach(() => {
    process.env = { ...previous };
    jest.restoreAllMocks();
    jest.useRealTimers();
  });
  it('accepts an ES256 access token with its exact JWKS kid and fixed endpoint', async () => {
    await expect(
      verifySupabaseToken(esToken(), settings),
    ).resolves.toMatchObject(claims);
    expect(fetchMock).toHaveBeenCalledWith(
      `${issuer}/.well-known/jwks.json`,
      expect.objectContaining({
        redirect: 'error',
        signal: expect.any(AbortSignal),
      }),
    );
  });
  it('accepts documented RS256 only with an RSA public key', async () => {
    fetchMock.mockResolvedValue(
      response([
        {
          ...rsa.publicKey.export({ format: 'jwk' }),
          kid: 'rsa-1',
          alg: 'RS256',
        },
      ]),
    );
    const token = sign(claims, rsa.privateKey, {
      ...options,
      algorithm: 'RS256',
      keyid: 'rsa-1',
    });
    await expect(verifySupabaseToken(token, settings)).resolves.toMatchObject(
      claims,
    );
  });
  it('accepts legacy HS256 only with the configured secret', async () => {
    const token = sign(claims, secret, { ...options, algorithm: 'HS256' });
    await expect(verifySupabaseToken(token, settings)).resolves.toMatchObject(
      claims,
    );
    delete process.env.SUPABASE_JWT_SECRET;
    await expect(
      verifySupabaseToken(token, supabaseTokenSettings()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('supports ES256 without a legacy signing secret', async () => {
    delete process.env.SUPABASE_JWT_SECRET;
    await expect(
      verifySupabaseToken(esToken(), {
        ...supabaseTokenSettings(),
        jwks: settings.jwks,
      }),
    ).resolves.toMatchObject(claims);
  });
  it.each(['none', 'HS384', 'HS512'] as const)(
    'rejects unallowlisted %s before fetching keys',
    async (algorithm) => {
      const token = sign(claims, algorithm === 'none' ? '' : secret, {
        ...options,
        algorithm,
      });
      await expect(verifySupabaseToken(token, settings)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
  it('rejects HS256 forged with the public key bytes, without JWKS fallback', async () => {
    const publicBytes = pair.publicKey.export({ format: 'der', type: 'spki' });
    const token = sign(claims, publicBytes, {
      ...options,
      algorithm: 'HS256',
      keyid: 'key-1',
    });
    await expect(verifySupabaseToken(token, settings)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('rejects unknown kid even when signed by an otherwise trusted key', async () => {
    await expect(
      verifySupabaseToken(esToken('unknown'), settings),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it('rejects kid-less ES256 before fetching keys', async () => {
    const token = sign(claims, pair.privateKey, {
      ...options,
      algorithm: 'ES256',
    });
    await expect(verifySupabaseToken(token, settings)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each(['ES256', 'HS256'] as const)(
    'keeps expiry, audience and issuer strict for %s',
    async (algorithm) => {
      for (const invalid of [
        { expiresIn: -1 },
        { audience: 'anon' },
        { issuer: 'https://attacker.invalid/auth/v1' },
      ]) {
        const token = sign(
          claims,
          algorithm === 'ES256' ? pair.privateKey : secret,
          { ...options, algorithm, keyid: 'key-1', ...invalid },
        );
        await expect(
          verifySupabaseToken(token, settings),
        ).rejects.toBeInstanceOf(UnauthorizedException);
      }
    },
  );
  it.each([
    { alg: 'RS256' },
    { kty: 'RSA' },
    { crv: 'P-384' },
    { use: 'enc' },
    { key_ops: ['sign'] },
    { d: 'private-key-forbidden' },
  ])('rejects incompatible or private JWK metadata %j', async (metadata) => {
    fetchMock.mockResolvedValue(response([{ ...jwk, ...metadata }]));
    await expect(
      verifySupabaseToken(esToken(), settings),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it.each([{}, { crv: 'P-256' }])(
    'rejects a real RSA JWK served for an ES256 header %j',
    async (extra) => {
      fetchMock.mockResolvedValue(
        response([
          {
            ...rsa.publicKey.export({ format: 'jwk' }),
            kid: 'key-1',
            ...extra,
          },
        ]),
      );
      await expect(
        verifySupabaseToken(esToken(), settings),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(settings.jwks.get('key-1', 'ES256')).rejects.toThrow(
        'Untrusted key',
      );
    },
  );
  it('rejects a real EC JWK served for an RS256 header', async () => {
    const { alg: _alg, use: _use, ...bareEcJwk } = jwk;
    fetchMock.mockResolvedValue(response([bareEcJwk]));
    const token = sign(claims, rsa.privateKey, {
      ...options,
      algorithm: 'RS256',
      keyid: 'key-1',
    });
    await expect(verifySupabaseToken(token, settings)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(settings.jwks.get('key-1', 'RS256')).rejects.toThrow(
      'Untrusted key',
    );
  });
  it('rejects an RSA key smaller than 2048 bits', async () => {
    const small = generateKeyPairSync('rsa', { modulusLength: 1024 });
    fetchMock.mockResolvedValue(
      response([
        { ...small.publicKey.export({ format: 'jwk' }), kid: 'small-1' },
      ]),
    );
    const encode = (value: object) =>
      Buffer.from(JSON.stringify(value)).toString('base64url');
    const signingInput = `${encode({ alg: 'RS256', typ: 'JWT', kid: 'small-1' })}.${encode(
      {
        ...claims,
        aud: options.audience,
        iss: issuer,
        exp: Math.floor(Date.now() / 1000) + 300,
      },
    )}`;
    const token = `${signingInput}.${createSign('RSA-SHA256')
      .update(signingInput)
      .sign(small.privateKey)
      .toString('base64url')}`;
    await expect(verifySupabaseToken(token, settings)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(settings.jwks.get('small-1', 'RS256')).rejects.toThrow(
      'RSA key too small',
    );
  });
  it('rejects a token signed with a different EC private key', async () => {
    const other = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const token = sign(claims, other.privateKey, {
      ...options,
      algorithm: 'ES256',
      keyid: 'key-1',
    });
    await expect(verifySupabaseToken(token, settings)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
  it('ignores token-controlled jku and embedded jwk', async () => {
    const token = esToken('key-1', {
      header: {
        alg: 'ES256',
        kid: 'key-1',
        jku: 'https://attacker.invalid/keys',
        jwk,
      },
    });
    await expect(verifySupabaseToken(token, settings)).resolves.toMatchObject(
      claims,
    );
    expect(fetchMock.mock.calls[0][0]).toBe(`${issuer}/.well-known/jwks.json`);
  });
  it('fails closed on fetch failure and rate-limits retries after failure', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    for (let i = 0; i < 10; i++)
      await expect(
        verifySupabaseToken(esToken(), settings),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('refuses a JWKS whose declared Content-Length exceeds the cap without reading the body', async () => {
    const pulled = jest.fn();
    // highWaterMark 0: the runtime does not read ahead on its own.
    const body = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          pulled();
          controller.enqueue(new Uint8Array(16));
          if (pulled.mock.calls.length >= 4) controller.close();
        },
      },
      { highWaterMark: 0 },
    );
    fetchMock.mockResolvedValue(
      new Response(body, {
        headers: { 'content-length': String(JWKS_MAX_BYTES + 1) },
      }),
    );
    await expect(
      verifySupabaseToken(esToken(), settings),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(pulled).not.toHaveBeenCalled();
  });
  it('stops reading an unbounded chunked JWKS at the cap and fails closed', async () => {
    let produced = 0;
    const cancelled = jest.fn();
    const chunk = new Uint8Array(32 * 1024);
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        produced += chunk.byteLength;
        controller.enqueue(chunk);
        if (produced >= 64 * chunk.byteLength) controller.close();
      },
      cancel: cancelled,
    });
    fetchMock.mockResolvedValue(new Response(body));
    await expect(
      verifySupabaseToken(esToken(), settings),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(cancelled).toHaveBeenCalledTimes(1);
    expect(produced).toBeLessThanOrEqual(JWKS_MAX_BYTES + 3 * chunk.byteLength);
  });
  it('aborts a stalled JWKS request at the fetch timeout', async () => {
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new Error('aborted')),
          );
        }),
    );
    const check = expect(
      verifySupabaseToken(esToken(), settings),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await jest.advanceTimersByTimeAsync(JWKS_TIMEOUT_MS);
    await check;
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
  });
  it('aborts a JWKS whose headers arrive but whose body stalls', async () => {
    fetchMock.mockImplementation((_url, init) => {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          init?.signal?.addEventListener('abort', () =>
            controller.error(new Error('aborted')),
          );
        },
      });
      return Promise.resolve(new Response(body));
    });
    const check = expect(
      verifySupabaseToken(esToken(), settings),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await jest.advanceTimersByTimeAsync(JWKS_TIMEOUT_MS);
    await check;
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
  });
  it('coalesces a concurrent unknown-kid flood and refreshes at most once per interval', async () => {
    await expect(
      verifySupabaseToken(esToken(), settings),
    ).resolves.toMatchObject(claims);
    jest.setSystemTime(Date.now() + JWKS_REFRESH_INTERVAL_MS);
    await Promise.all(
      Array.from({ length: 30 }, (_, i) =>
        expect(
          verifySupabaseToken(esToken(`unknown-${i}`), settings),
        ).rejects.toBeInstanceOf(UnauthorizedException),
      ),
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await expect(
      verifySupabaseToken(esToken('another'), settings),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    jest.setSystemTime(Date.now() + JWKS_REFRESH_INTERVAL_MS);
    await expect(
      verifySupabaseToken(esToken('next'), settings),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
  it('keeps known keys cached, refreshes expired keys, and never trusts stale keys on outage', async () => {
    await expect(
      verifySupabaseToken(esToken(), settings),
    ).resolves.toMatchObject(claims);
    await expect(
      verifySupabaseToken(esToken(), settings),
    ).resolves.toMatchObject(claims);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    jest.setSystemTime(Date.now() + JWKS_TTL_MS);
    fetchMock.mockRejectedValue(new Error('outage'));
    await expect(
      verifySupabaseToken(esToken(), settings),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it('admits a rotated key only after a permitted refresh', async () => {
    await expect(
      verifySupabaseToken(esToken(), settings),
    ).resolves.toMatchObject(claims);
    fetchMock.mockImplementation(() =>
      Promise.resolve(response([{ ...jwk, kid: 'rotated' }])),
    );
    await expect(
      verifySupabaseToken(esToken('rotated'), settings),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    jest.setSystemTime(Date.now() + JWKS_REFRESH_INTERVAL_MS);
    await expect(
      verifySupabaseToken(esToken('rotated'), settings),
    ).resolves.toMatchObject(claims);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it.each([
    new Response('{}', { status: 503 }),
    response([jwk, jwk]),
    new Response('invalid json'),
    new Response('{}'),
  ])('rejects invalid JWKS responses', async (result) => {
    fetchMock.mockResolvedValue(result);
    await expect(
      verifySupabaseToken(esToken(), settings),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it.each(['', 'bad.token', 'x'.repeat(16385)])(
    'rejects malformed or oversized input',
    async (token) => {
      await expect(verifySupabaseToken(token, settings)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    },
  );
  it.each(['ES256', 'HS256'] as const)(
    'preserves the stricter BFF claim contract for %s',
    async (algorithm) => {
      const key = algorithm === 'ES256' ? pair.privateKey : secret;
      await expect(
        verifyBffProviderToken(
          sign(claims, key, { ...options, algorithm, keyid: 'key-1' }),
          settings,
        ),
      ).resolves.toMatchObject(claims);
      for (const invalid of [
        { session_id: '' },
        { role: 'anon' },
        { iat: Math.floor(Date.now() / 1000) + 10 },
      ]) {
        await expect(
          verifyBffProviderToken(
            sign({ ...claims, ...invalid }, key, {
              ...options,
              algorithm,
              keyid: 'key-1',
            }),
            settings,
          ),
        ).rejects.toBeInstanceOf(UnauthorizedException);
      }
    },
  );
  it.each([
    '',
    'ftp://wrong.invalid',
    'https://user:password@unit.supabase.co',
    'https://unit.supabase.co/other',
  ])(
    'rejects unavailable or invalid server verification configuration',
    (value) => {
      process.env.SUPABASE_URL = value;
      delete process.env.VITE_SUPABASE_URL;
      delete process.env.SUPABASE_JWT_SECRET;
      expect(() => supabaseTokenSettings()).toThrow();
    },
  );
});
