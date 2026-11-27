import {
  GoTrueMfaProvider,
  type MfaTokenValidator,
} from './gotrue-mfa-provider.helper';
import type { BffMfaCustody } from './bff-mfa-custody.helper';
import type { CeremonyContext } from './ceremony-context.helper';

// Purpose step-up (password + TOTP) against the real GoTrue reply shapes.
// Measured on local staging (supabase/gotrue, 2026-11-20): during a step-up the
// throwaway password-proof session's /logout?scope=local answers
// 403 {"code":"session_not_found"} while /token and /factors/:id/verify both
// answer 200. Before the fix, that failed release turned every valid step-up
// into AUTH.MFA.VERIFICATION_FAILED, so no role grant could be issued on a
// fresh install (INV-AUTHZ-044).
const ORIGIN = 'https://auth.example.test';
const USER = '5e1f000d-0000-4000-8000-000000000002';
const FACTOR = '0b8f6a52-3c1e-4c5a-9d55-8f0f2b1c7a10';
const CTX: CeremonyContext = {
  userId: USER,
  tenantId: null,
  role: 'platform_admin',
  sessionId: '7f3a2b10-1111-4222-8333-944455556666',
  generation: 0,
  handleDigest: 'v1.' + 'a'.repeat(64),
};
const aal2Token = `h.${Buffer.from(JSON.stringify({ aal: 'aal2' })).toString('base64url')}.s`;

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function setup(opts: { logoutStatus: number; passwordStatus?: number }) {
  const custody = {
    capture: jest.fn().mockResolvedValue({
      epoch: 1,
      envelope: 'env',
      credentials: {
        accessToken: 'session-access',
        refreshToken: 'session-refresh',
      },
    }),
    grant: jest.fn().mockResolvedValue(undefined),
  } as unknown as BffMfaCustody & { grant: jest.Mock };
  const validator: MfaTokenValidator = {
    validateProviderAccessToken: jest
      .fn()
      .mockResolvedValue({
        userId: USER,
        sessionId: 'provider-session',
        tenant_id: null,
      }),
  } as never;
  const transport = jest.fn(async (url: string) => {
    const path = url.slice(`${ORIGIN}/auth/v1`.length);
    if (path === '/user')
      return reply({ id: USER, email: 'operator@example.test' });
    if (path === '/token?grant_type=password')
      return opts.passwordStatus && opts.passwordStatus !== 200
        ? reply({ code: 'invalid_credentials' }, opts.passwordStatus)
        : reply({
            token_type: 'bearer',
            access_token: 'proof-access',
            refresh_token: 'proof-refresh',
          });
    if (path === '/logout?scope=local')
      return opts.logoutStatus === 204
        ? new Response(null, { status: 204 })
        : reply({ code: 'session_not_found' }, opts.logoutStatus);
    if (path === `/factors/${FACTOR}/challenge`)
      return reply({ id: 'challenge-1' });
    if (path === `/factors/${FACTOR}/verify`)
      return reply({
        token_type: 'bearer',
        access_token: aal2Token,
        refresh_token: 'aal2-refresh',
      });
    return reply({ code: 'unexpected' }, 500);
  });
  const provider = new GoTrueMfaProvider(
    ORIGIN,
    'anon-key',
    custody,
    validator,
    transport as unknown as typeof fetch,
  );
  return { provider, custody, transport };
}

const logoutCalls = (transport: jest.Mock) =>
  transport.mock.calls.filter(([url]) =>
    String(url).endsWith('/logout?scope=local'),
  );

describe('GoTrue purpose step-up (assure)', () => {
  it('INV-AUTHZ-044 grants assurance when the throwaway proof session is already gone (logout 403 session_not_found)', async () => {
    const { provider, custody, transport } = setup({ logoutStatus: 403 });
    await expect(
      provider.assure(CTX, FACTOR, '123456', 'correct-password'),
    ).resolves.toBe(true);
    expect(custody.grant).toHaveBeenCalledTimes(1);
    const calls = logoutCalls(transport);
    expect(calls).toHaveLength(1);
    expect((calls[0][1] as RequestInit).headers).toMatchObject({
      Authorization: 'Bearer proof-access',
    });
  });

  it('INV-AUTHZ-044 grants assurance and releases the proof session when logout succeeds', async () => {
    const { provider, custody, transport } = setup({ logoutStatus: 204 });
    await expect(
      provider.assure(CTX, FACTOR, '123456', 'correct-password'),
    ).resolves.toBe(true);
    expect(custody.grant).toHaveBeenCalledTimes(1);
    expect(logoutCalls(transport)).toHaveLength(1);
  });

  it('INV-AUTHZ-044 still refuses a wrong current password even though logout failures are tolerated', async () => {
    const { provider, custody, transport } = setup({
      logoutStatus: 403,
      passwordStatus: 400,
    });
    await expect(
      provider.assure(CTX, FACTOR, '123456', 'wrong-password'),
    ).resolves.toBe(false);
    expect(custody.grant).not.toHaveBeenCalled();
    expect(logoutCalls(transport)).toHaveLength(0);
  });
});
