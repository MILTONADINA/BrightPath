import { BffMfaCustody } from './bff-mfa-custody.helper';
import type { CeremonyContext } from './ceremony-context.helper';
import {
  GoTrueMfaProvider,
  type MfaTokenValidator,
} from './gotrue-mfa-provider.helper';

const ORIGIN = 'https://auth.example.test';
const USER = '5e1f000d-0000-4000-8000-000000000003';
const FACTOR = '0b8f6a52-3c1e-4c5a-9d55-8f0f2b1c7a11';
const CTX: CeremonyContext = {
  userId: USER,
  tenantId: null,
  role: 'platform_admin',
  sessionId: '7f3a2b10-1111-4222-8333-944455556677',
  generation: 0,
  handleDigest: 'v1.' + 'b'.repeat(64),
};
const aal2Token = `h.${Buffer.from(JSON.stringify({ aal: 'aal2' })).toString('base64url')}.s`;
const aal1Token = `h.${Buffer.from(JSON.stringify({ aal: 'aal1' })).toString('base64url')}.s`;

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

/**
 * Only the TOTP challenge and verify legs are answered; any other provider
 * call fails the request, so a refusal is never explained by a stray route.
 */
function setup(verifyBody: Record<string, unknown>, grantFails = false) {
  const custody = Object.assign(Object.create(BffMfaCustody.prototype), {
    capture: jest.fn().mockResolvedValue({
      epoch: 1,
      envelope: 'env',
      credentials: {
        accessToken: 'session-access',
        refreshToken: 'session-refresh',
      },
    }),
    grant: grantFails
      ? jest.fn().mockRejectedValue(new Error('storage down'))
      : jest.fn().mockResolvedValue(undefined),
  });
  const validator: MfaTokenValidator = {
    validateProviderAccessToken: jest.fn().mockResolvedValue({
      userId: USER,
      sessionId: 'provider-session',
      tenant_id: null,
    }),
  };
  const transport = jest.fn(async (url: string) => {
    const path = url.slice(`${ORIGIN}/auth/v1`.length);
    if (path === `/factors/${FACTOR}/challenge`)
      return reply({ id: 'challenge-1' });
    if (path === `/factors/${FACTOR}/verify`) return reply(verifyBody);
    return reply({ code: 'unexpected' }, 500);
  });
  const provider = new GoTrueMfaProvider(
    ORIGIN,
    'anon-key',
    custody as BffMfaCustody,
    validator,
    transport,
  );
  return { provider, custody, validator };
}

const bearer = (access_token: string) => ({
  token_type: 'bearer',
  access_token,
  refresh_token: 'aal2-refresh',
});

describe('GoTrue MFA assurance refusals (assure)', () => {
  it('grants assurance for a valid aal2 TOTP proof (positive control)', async () => {
    const { provider, custody } = setup(bearer(aal2Token));

    await expect(provider.assure(CTX, FACTOR, '123456')).resolves.toBe(true);
    expect(custody.grant).toHaveBeenCalledTimes(1);
  });

  it('refuses when the captured session belongs to another principal', async () => {
    const { provider, custody, validator } = setup(bearer(aal2Token));
    jest.mocked(validator.validateProviderAccessToken).mockResolvedValue({
      userId: '5e1f000d-0000-4000-8000-0000000000ff',
      sessionId: 'provider-session',
      tenant_id: null,
    });

    await expect(provider.assure(CTX, FACTOR, '123456')).resolves.toBe(false);
    expect(custody.grant).not.toHaveBeenCalled();
  });

  it('refuses a TOTP reply that is not a bearer token', async () => {
    const { provider, custody } = setup({
      ...bearer(aal2Token),
      token_type: 'mac',
    });

    await expect(provider.assure(CTX, FACTOR, '123456')).resolves.toBe(false);
    expect(custody.grant).not.toHaveBeenCalled();
  });

  it('refuses a verified token that is not at aal2', async () => {
    const { provider, custody } = setup(bearer(aal1Token));

    await expect(provider.assure(CTX, FACTOR, '123456')).resolves.toBe(false);
    expect(custody.grant).not.toHaveBeenCalled();
  });

  it('never elevates when the custody write fails', async () => {
    const { provider, custody } = setup(bearer(aal2Token), true);

    await expect(provider.assure(CTX, FACTOR, '123456')).resolves.toBe(false);
    expect(custody.grant).toHaveBeenCalledTimes(1);
  });
});
