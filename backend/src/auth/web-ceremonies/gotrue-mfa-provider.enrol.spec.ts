import {
  GoTrueMfaProvider,
  type MfaTokenValidator,
} from './gotrue-mfa-provider.helper';
import type { BffMfaCustody } from './bff-mfa-custody.helper';
import type { CeremonyContext } from './ceremony-context.helper';
import { providerRequestPrincipal } from '../provider-principal-request.helper';

// TOTP enrolment against the real GoTrue reply shape. Measured on
// supabase/gotrue v2.197 (local staging, 2026-11-19): the enrolment reply is
// ~518 KB because it embeds the QR code as an SVG data URI, and a second
// factor with the same friendly name is refused with 422
// mfa_factor_name_conflict.
const ORIGIN = 'https://auth.example.test';
const USER = '5e1f000d-0000-4000-8000-000000000001';
const FACTOR = '0b8f6a52-3c1e-4c5a-9d55-8f0f2b1c7a10';
const CTX: CeremonyContext = {
  userId: USER,
  tenantId: null,
  role: 'platform_admin',
  sessionId: '7f3a2b10-1111-4222-8333-944455556666',
  generation: 0,
  handleDigest: 'v1.' + 'a'.repeat(64),
};

const custody = {
  capture: jest.fn().mockResolvedValue({
    epoch: 1,
    envelope: 'env',
    credentials: { accessToken: 'access-token', refreshToken: 'refresh-token' },
  }),
} as unknown as BffMfaCustody;
const validator: MfaTokenValidator = {
  validateProviderAccessToken: jest.fn().mockResolvedValue({
    userId: USER,
    sessionId: 'provider-session',
    tenant_id: null,
  }),
} as never;

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
const enrolment = (
  qrBytes: number,
  uri = 'otpauth://totp/BrightPath:admin?secret=JBSWY3DPEHPK3PXP',
) => ({
  id: FACTOR,
  type: 'totp',
  totp: {
    qr_code: 'data:image/svg+xml;utf-8,' + 'x'.repeat(qrBytes),
    secret: 'JBSWY3DPEHPK3PXP',
    uri,
  },
});

function provider(transport: jest.Mock) {
  return new GoTrueMfaProvider(
    ORIGIN,
    'anon-key',
    custody,
    validator,
    transport as unknown as typeof fetch,
  );
}

describe('GoTrue TOTP enrolment', () => {
  it('accepts the real-size enrolment reply (QR code SVG > 256 KB)', async () => {
    const transport = jest.fn().mockResolvedValue(reply(enrolment(406_128)));
    await expect(provider(transport).enrollTotp(USER, CTX)).resolves.toEqual({
      factorId: FACTOR,
      otpauthUri: expect.stringMatching(/^otpauth:\/\/totp\//),
    });
    expect(providerRequestPrincipal(transport.mock.calls[0][1])).toEqual({
      userId: USER,
    });
  });

  it('still refuses an enrolment reply over 1 MiB', async () => {
    const transport = jest.fn().mockResolvedValue(reply(enrolment(1_100_000)));
    await expect(
      provider(transport).enrollTotp(USER, CTX),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'AUTH.CEREMONY.UNAVAILABLE' }),
    });
  });

  it('names every attempt uniquely so an abandoned factor never blocks a retry', async () => {
    const transport = jest
      .fn()
      .mockImplementation(() => Promise.resolve(reply(enrolment(10))));
    const p = provider(transport);
    await p.enrollTotp(USER, CTX);
    await p.enrollTotp(USER, CTX);
    const names = transport.mock.calls.map(
      ([, init]: [string, RequestInit]) =>
        JSON.parse(String(init.body)).friendly_name,
    );
    expect(names).toHaveLength(2);
    expect(names[0]).toMatch(/^brightpath-[0-9a-f-]{36}$/);
    expect(names[1]).not.toBe(names[0]);
  });

  it('removes the provider factor when the reply is unusable, then fails closed', async () => {
    const transport = jest
      .fn()
      .mockResolvedValueOnce(reply(enrolment(10, 'https://not-an-otpauth-uri')))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    await expect(
      provider(transport).enrollTotp(USER, CTX),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'AUTH.CEREMONY.UNAVAILABLE' }),
    });
    expect(transport).toHaveBeenCalledTimes(2);
    const [url, init] = transport.mock.calls[1] as [string, RequestInit];
    expect(url).toBe(`${ORIGIN}/auth/v1/factors/${FACTOR}`);
    expect(init.method).toBe('DELETE');
  });
});
