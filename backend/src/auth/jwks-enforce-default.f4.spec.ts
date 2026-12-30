/**
 * F4 (AUTH-006): the legacy shared HS256 secret was retired as a signing input
 * on 2026-11-24, so an unset AUTH_JWKS_VALIDATION must mean `enforce`, `dual`
 * is an explicit opt-in that only a non-release runtime may hold, and a
 * release-restricted runtime refuses to boot (and refuses every HS256 token)
 * when the mode is not `enforce`.
 */
import { generateKeyPairSync } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import { sign, type SignOptions } from 'jsonwebtoken';
import {
  assertJwksValidationPermitted,
  jwksValidationMode,
} from './jwks-validation-flag.helper';
import {
  supabaseTokenSettings,
  verifySupabaseToken,
} from './supabase-token-verification.helper';
import { SupabaseJwksCache } from './supabase-jwks.helper';

const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
const rsaPem = rsa.publicKey.export({ format: 'pem', type: 'spki' });
const secret = 'f4-synthetic-legacy-shared-secret';
const url = 'https://f4.supabase.co';
const issuer = `${url}/auth/v1`;
const claims = { sub: 'user-1', role: 'authenticated', session_id: 's-1' };
const options: SignOptions = {
  audience: 'authenticated',
  issuer,
  expiresIn: 300,
};
const hs256 = (key: string | Buffer = secret, extra: SignOptions = {}) =>
  sign(claims, key, { ...options, algorithm: 'HS256', ...extra });

describe('F4 AUTH-006 JWKS validation defaults to enforce', () => {
  const previous = { ...process.env };
  const fetchMock = jest.fn<typeof fetch>();
  const verify = (token: string) =>
    verifySupabaseToken(token, {
      ...supabaseTokenSettings(),
      jwks: new SupabaseJwksCache(issuer),
    });
  beforeEach(() => {
    process.env.SUPABASE_URL = url;
    process.env.SUPABASE_JWT_SECRET = secret;
    process.env.NODE_ENV = 'test';
    delete process.env.AUTH_JWKS_VALIDATION;
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    fetchMock.mockReset().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            keys: [
              {
                ...rsa.publicKey.export({ format: 'jwk' }),
                kid: 'rsa-1',
                alg: 'RS256',
              },
            ],
          }),
        ),
      ),
    );
    jest.spyOn(globalThis, 'fetch').mockImplementation(fetchMock);
  });
  afterEach(() => {
    process.env = { ...previous };
    jest.restoreAllMocks();
  });

  it('unset and empty resolve to enforce', () => {
    expect(jwksValidationMode(undefined)).toBe('enforce');
    expect(jwksValidationMode('')).toBe('enforce');
  });

  it('default mode refuses an HS256 token signed with the configured secret', async () => {
    await expect(verify(hs256())).rejects.toBeInstanceOf(UnauthorizedException);
    expect(supabaseTokenSettings().secretOrKey).toBeUndefined();
  });

  it('explicit dual accepts it outside a restricted runtime', async () => {
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    await expect(verify(hs256())).resolves.toMatchObject(claims);
  });

  it.each([
    ['production', {}],
    ['unset NODE_ENV', { NODE_ENV: '' }],
    ['Vercel', { VERCEL: '1' }],
    ['VERCEL_ENV', { VERCEL_ENV: 'preview' }],
  ])(
    'restricted runtime (%s) with dual fails closed at boot and per token',
    async (_name, env) => {
      Object.assign(process.env, { NODE_ENV: 'production' }, env);
      process.env.AUTH_JWKS_VALIDATION = 'dual';
      expect(() => assertJwksValidationPermitted(process.env)).toThrow(
        'AUTH_JWKS_VALIDATION',
      );
      await expect(verify(hs256())).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(supabaseTokenSettings().secretOrKey).toBeUndefined();
    },
  );

  it('restricted runtime accepts enforce and an unset mode at boot', () => {
    process.env.NODE_ENV = 'production';
    expect(() => assertJwksValidationPermitted(process.env)).not.toThrow();
    process.env.AUTH_JWKS_VALIDATION = 'enforce';
    expect(() => assertJwksValidationPermitted(process.env)).not.toThrow();
  });

  it.each([undefined, 'enforce', 'dual'])(
    'algorithm confusion (RS256 public key as HS256 secret) is refused with mode %s',
    async (mode) => {
      if (mode) process.env.AUTH_JWKS_VALIDATION = mode;
      const pem = String(rsaPem);
      for (const token of [
        hs256(pem),
        hs256(Buffer.from(pem)),
        // RS256 header, body MAC'd with the public key text.
        hs256(pem, { keyid: 'rsa-1' }).replace(
          /^[^.]+/,
          Buffer.from(
            JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'rsa-1' }),
          ).toString('base64url'),
        ),
      ])
        await expect(verify(token)).rejects.toBeInstanceOf(
          UnauthorizedException,
        );
    },
  );
});
