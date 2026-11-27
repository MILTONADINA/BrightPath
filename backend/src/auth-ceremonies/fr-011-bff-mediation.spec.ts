import 'reflect-metadata';
import type { Request } from 'express';
import { ForbiddenException } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { BFF_ROUTE_MODE_KEY } from '../auth/bff-route-mode.decorator';
import { BffWebSessionController } from '../auth/bff-web-session.controller';
import { BffSessionStatusDto } from '../auth/dto/bff-web-session.dto';
import { MfaCeremonyController } from './mfa-ceremony.controller';
import { RecoveryController } from './recovery.controller';

// FR-011 (ADR-005, INV-SEC-015): portal login, refresh, recovery,
// reauthentication, MFA elevation and logout are mediated by NestJS under the
// BFF session boundary: no provider token in any browser response, every
// cookie-authenticated unsafe request passes exact Origin, Fetch Metadata and
// session-bound CSRF, and cookie + Bearer is rejected.

const origin = 'https://portal.brightpath.example';
const crypto = new BffSessionCrypto('k1', [
  {
    id: 'k1',
    handleKey: Buffer.alloc(32, 17),
    encryptionKey: Buffer.alloc(32, 29),
  },
]);
const policy = new BffHttpPolicy(origin, 3600, crypto);
const handle = crypto.createHandle().handle;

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

const route = (controller: object, name: string) => {
  const fn = (controller as { prototype: Record<string, unknown> }).prototype[
    name
  ] as object;
  return {
    path: Reflect.getMetadata(PATH_METADATA, fn) as string,
    method: Reflect.getMetadata(METHOD_METADATA, fn) as number,
    mode: Reflect.getMetadata(BFF_ROUTE_MODE_KEY, fn) as string | undefined,
  };
};

describe('FR-011 BFF mediation of portal credential ceremonies', () => {
  it('login, refresh and logout are BFF cookie routes under auth/web-session', () => {
    expect(Reflect.getMetadata(PATH_METADATA, BffWebSessionController)).toBe(
      'auth/web-session',
    );
    expect(route(BffWebSessionController, 'login')).toMatchObject({
      path: 'login',
      mode: 'login',
    });
    expect(route(BffWebSessionController, 'refresh')).toMatchObject({
      path: 'refresh',
      mode: 'handle',
    });
    expect(route(BffWebSessionController, 'logout')).toMatchObject({
      path: 'logout',
      mode: 'handle',
    });
    expect(route(BffWebSessionController, 'status')).toMatchObject({
      path: 'status',
      mode: 'principal',
    });
  });

  it('the browser response DTO carries no provider token and no handle', () => {
    const dto = new BffSessionStatusDto();
    const keys = Object.keys({
      ...dto,
      principal: undefined,
      csrfToken: undefined,
    });
    expect(keys.sort()).toEqual(['csrfToken', 'principal']);
    // csrfToken is the ADR-005 double-submit CSRF value, not a provider token.
    for (const k of keys)
      expect(k).not.toMatch(/access|refresh|(?<!csrf)token$|handle/i);
    expect('providerToken').toMatch(/access|refresh|(?<!csrf)token$|handle/i);
  });

  it('recovery and MFA ceremonies are NestJS routes the portal client calls', () => {
    const recoveryPaths = Object.getOwnPropertyNames(
      RecoveryController.prototype,
    )
      .map((n) =>
        Reflect.getMetadata(
          PATH_METADATA,
          (RecoveryController.prototype as never)[n],
        ),
      )
      .filter(Boolean);
    expect(recoveryPaths).toEqual(
      expect.arrayContaining([
        'recovery/request',
        'recovery/complete',
        'setup/complete',
      ]),
    );
    expect(Reflect.getMetadata(PATH_METADATA, MfaCeremonyController)).toBe(
      'auth/mfa',
    );
    const mfaPaths = Object.getOwnPropertyNames(MfaCeremonyController.prototype)
      .map((n) =>
        Reflect.getMetadata(
          PATH_METADATA,
          (MfaCeremonyController.prototype as never)[n],
        ),
      )
      .filter(Boolean);
    expect(mfaPaths).toEqual(
      expect.arrayContaining(['enroll', 'challenge', 'replace', 'remove']),
    );
  });

  it('admits a cookie-authenticated unsafe request with exact Origin, Fetch Metadata and CSRF', () => {
    expect(() => policy.assertRequest(request('POST'), handle)).not.toThrow();
  });

  it.each([
    ['wrong origin', { origin: 'https://evil.example' }],
    ['cross-site fetch', { 'sec-fetch-site': 'cross-site' }],
    ['navigate mode', { 'sec-fetch-mode': 'navigate' }],
    ['missing CSRF', { 'x-bp-csrf': undefined }],
    ['wrong CSRF', { 'x-bp-csrf': 'A'.repeat(43) }],
  ])('rejects an unsafe cookie request with %s', (_label, overrides) => {
    expect(() =>
      policy.assertRequest(request('POST', overrides), handle),
    ).toThrow(ForbiddenException);
  });

  it('rejects a request carrying both the session cookie and a Bearer token', () => {
    const req = request('POST', { authorization: 'Bearer provider-access' });
    expect(() => policy.sessionHandle(req)).toThrow(ForbiddenException);
    expect(() => policy.assertRequest(req, handle)).toThrow(ForbiddenException);
    const get = request('GET', {
      authorization: 'Bearer provider-access',
      origin: undefined,
      'x-bp-csrf': undefined,
    });
    expect(() => policy.sessionHandle(get)).toThrow(ForbiddenException);
  });

  it('the anonymous login ceremony still demands exact Origin and Fetch Metadata', () => {
    const anon = request('POST', { cookie: undefined, 'x-bp-csrf': undefined });
    expect(() => policy.assertAnonymousUnsafe(anon)).not.toThrow();
    expect(() =>
      policy.assertAnonymousUnsafe(
        request('POST', { cookie: undefined, origin: 'https://evil.example' }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('a duplicated session cookie is refused rather than read as anonymous', () => {
    const req = request('POST', {
      cookie: `${BFF_COOKIE}=${handle}; ${BFF_COOKIE}=${handle}`,
    });
    expect(() => policy.sessionHandle(req)).toThrow(ForbiddenException);
  });
});
