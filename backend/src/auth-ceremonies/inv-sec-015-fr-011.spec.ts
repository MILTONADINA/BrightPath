import 'reflect-metadata';
import type { Request } from 'express';
import { ForbiddenException } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { BFF_ROUTE_MODE_KEY } from '../auth/bff-route-mode.decorator';
import { BffWebSessionController } from '../auth/bff-web-session.controller';
import { BffSessionStatusDto } from '../auth/dto/bff-web-session.dto';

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
  method: string,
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

const modeOf = (name: string) =>
  Reflect.getMetadata(
    BFF_ROUTE_MODE_KEY,
    (BffWebSessionController.prototype as unknown as Record<string, object>)[
      name
    ],
  ) as string | undefined;

describe('INV-SEC-015 FR-011: portal ceremonies are mediated by the NestJS BFF session boundary', () => {
  it('INV-SEC-015 FR-011: login, refresh and logout are BFF-moded routes of auth/web-session', () => {
    expect(Reflect.getMetadata(PATH_METADATA, BffWebSessionController)).toBe(
      'auth/web-session',
    );
    expect([modeOf('login'), modeOf('refresh'), modeOf('logout')]).toEqual([
      'login',
      'handle',
      'handle',
    ]);
  });

  it('INV-SEC-015 FR-011: the browser-facing session DTO exposes only principal and CSRF value, never a provider token', () => {
    const props = (
      Reflect.getMetadata(
        'swagger/apiModelPropertiesArray',
        BffSessionStatusDto.prototype,
      ) as string[]
    )
      .map((p) => p.replace(/^:/, ''))
      .sort();
    expect(props).toEqual(['csrfToken', 'principal']);
  });

  it('INV-SEC-015 FR-011: an unsafe cookie request needs exact Origin, Fetch Metadata and the session-bound CSRF value', () => {
    expect(() => policy.assertRequest(request('POST'), handle)).not.toThrow();
    for (const overrides of [
      { origin: 'https://evil.example' },
      { 'sec-fetch-site': 'cross-site' },
      { 'sec-fetch-mode': 'navigate' },
      { 'x-bp-csrf': undefined },
      { 'x-bp-csrf': 'A'.repeat(43) },
    ]) {
      expect(() =>
        policy.assertRequest(request('POST', overrides), handle),
      ).toThrow(ForbiddenException);
    }
  });

  it('INV-SEC-015 FR-011: a CSRF value minted for another session handle is refused', () => {
    const other = crypto.createHandle().handle;
    expect(() =>
      policy.assertRequest(
        request('POST', { 'x-bp-csrf': policy.csrfToken(other) }),
        handle,
      ),
    ).toThrow(ForbiddenException);
  });

  it('INV-SEC-015 FR-011: a request carrying both the session cookie and a Bearer token is rejected', () => {
    const both = request('POST', { authorization: 'Bearer abc' });
    expect(() => policy.sessionHandle(both)).toThrow(ForbiddenException);
    expect(() => policy.assertRequest(both, handle)).toThrow(
      ForbiddenException,
    );
  });

  it('INV-SEC-015 FR-011: anonymous login still demands exact Origin and Fetch Metadata', () => {
    const anon = { cookie: undefined, 'x-bp-csrf': undefined };
    expect(() =>
      policy.assertAnonymousUnsafe(request('POST', anon)),
    ).not.toThrow();
    expect(() =>
      policy.assertAnonymousUnsafe(
        request('POST', { ...anon, origin: 'https://evil.example' }),
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      policy.assertAnonymousUnsafe(
        request('POST', { ...anon, 'sec-fetch-site': 'cross-site' }),
      ),
    ).toThrow(ForbiddenException);
  });
});
