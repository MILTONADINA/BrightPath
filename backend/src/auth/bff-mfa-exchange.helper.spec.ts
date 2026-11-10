import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { BffMfaExchange } from './bff-mfa-exchange.helper';

const origin = 'https://identity.brightpath.example';
const apiKey = 'anon-key-test-0123456789';
const factor = '50000000-0000-4000-8000-000000000001';

function transport(status: number, body: unknown = {}) {
  return jest.fn(
    async (_url: string, _init: RequestInit) =>
      new Response(body === null ? null : JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
  );
}

function exchangeWith(fetchImpl: jest.Mock) {
  return new BffMfaExchange(origin, apiKey, 5000, fetchImpl as typeof fetch);
}

describe('BffMfaExchange (provider factor calls, FR-004)', () => {
  it('rejects an unsafe origin or key at construction', () => {
    expect(
      () => new BffMfaExchange('http://insecure.example', apiKey, 5000),
    ).toThrow('Invalid BFF provider configuration');
    expect(() => new BffMfaExchange(origin, 'bad key', 5000)).toThrow(
      'Invalid BFF provider configuration',
    );
  });

  it('enrols with the caller bearer, no redirects, no cookies, no store', async () => {
    const fetchImpl = transport(200, {
      id: factor,
      totp: { qr_code: 'data:x', secret: 'SECRET', uri: 'otpauth://x' },
    });
    const out = await exchangeWith(fetchImpl).enrollTotp('access-token');
    expect(out).toEqual({
      factorId: factor,
      qrCode: 'data:x',
      secret: 'SECRET',
      uri: 'otpauth://x',
    });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${origin}/auth/v1/factors`);
    expect(init.redirect).toBe('error');
    expect(init.credentials).toBe('omit');
    expect(init.cache).toBe('no-store');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer access-token',
    );
    expect(JSON.parse(String(init.body))).toEqual({ factor_type: 'totp' });
  });

  it('maps a conflicting enrolment to 409 without echoing the provider body', async () => {
    const fetchImpl = transport(422, {
      msg: 'factor limit reached secret=LEAK',
    });
    const error = await exchangeWith(fetchImpl)
      .enrollTotp('access-token')
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ConflictException);
    expect(
      JSON.stringify((error as ConflictException).getResponse()),
    ).not.toContain('LEAK');
  });

  it('refuses a wrong verification code with a generic 401', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(
        new Response('{"msg":"invalid code"}', { status: 400 }),
      );
    const error = await exchangeWith(fetchImpl as jest.Mock)
      .verifyFactor('access-token', factor, 'challenge-1', '000000')
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as Error).message).toBe('Verification code was not accepted');
  });

  it('answers 503 on a provider outage and never a success', async () => {
    const error = await exchangeWith(transport(503, {}))
      .listFactors('access-token')
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ServiceUnavailableException);
  });

  it('refuses removal of a factor the caller does not own with a generic 400', async () => {
    const error = await exchangeWith(transport(404, {}))
      .deleteFactor('access-token', factor)
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as Error).message).toBe('Factor could not be changed');
  });

  it('ends only the local session when scope is local', async () => {
    const fetchImpl = transport(204, null);
    await exchangeWith(fetchImpl).signOut('access-token', 'local');
    const [url] = fetchImpl.mock.calls[0] as [string];
    expect(url).toBe(`${origin}/auth/v1/logout?scope=local`);
  });
});
