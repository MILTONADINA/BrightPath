import {
  BadRequestException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { BffRecoveryLifecycle } from './bff-recovery.helper';
import { BffSetupLifecycle } from './bff-setup.helper';
import { BffMfaLifecycle } from './bff-mfa.helper';

/**
 * Security events for the ceremonies (CLAUDE.md rule 8): every accepted,
 * refused, denied, limited and unavailable outcome leaves one coded line, and
 * no line carries an address, token, code, password or user id.
 */

const userId = '20000000-0000-4000-8000-0000000000ca';
const tenantId = '30000000-0000-4000-8000-0000000000ca';
const email = 'secret.person@school.example';
const SECRETS = [userId, email, 'hash-secret-1', 'pw-secret-1', '424242'];

let logged: jest.SpyInstance;
let warned: jest.SpyInstance;

beforeEach(() => {
  logged = jest
    .spyOn(Logger.prototype, 'log')
    .mockImplementation(() => undefined);
  warned = jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);
});

afterEach(() => {
  logged.mockRestore();
  warned.mockRestore();
});

function lines(): string[] {
  return [...logged.mock.calls, ...warned.mock.calls].map((c) =>
    c.map((part) => String(part)).join(' '),
  );
}

function expectLine(event: string, outcome: string) {
  expect(lines().some((l) => l.includes(event) && l.includes(outcome))).toBe(
    true,
  );
  for (const secret of SECRETS)
    expect(lines().join('\n')).not.toContain(secret);
}

describe('ceremony security events', () => {
  it('records an accepted setup and no identifiers', async () => {
    const deps = {
      invitations: { emailFor: jest.fn(async () => email) },
      users: { idFor: jest.fn(async () => userId) },
      acceptance: {
        acceptInvitation: jest.fn(async () => ({ success: true })),
      },
      admin: { setPassword: jest.fn(async () => undefined) },
    };
    const lifecycle = new BffSetupLifecycle(deps as never, {
      revokeAll: jest.fn(async () => undefined),
    });
    await lifecycle.complete('hash-secret-1', 'pw-secret-1');
    expectLine('setup.complete', 'accepted');
  });

  it('records a refused setup with its coded outcome only', async () => {
    const deps = {
      invitations: { emailFor: jest.fn(async () => null) },
      users: { idFor: jest.fn() },
      acceptance: { acceptInvitation: jest.fn() },
      admin: { setPassword: jest.fn() },
    };
    const lifecycle = new BffSetupLifecycle(deps as never, {
      revokeAll: jest.fn(),
    });
    await expect(
      lifecycle.complete('hash-secret-1', 'pw-secret-1'),
    ).rejects.toThrow();
    expectLine('setup.complete', 'refused');
  });

  it('records a spent recovery budget as limited, with no mail sent', async () => {
    const provider = { requestRecovery: jest.fn(async () => undefined) };
    const lifecycle = new BffRecoveryLifecycle(
      { revokeAll: jest.fn() } as never,
      provider as never,
      { validateProviderAccessToken: jest.fn() } as never,
      { allow: jest.fn(async () => false) },
    );
    await lifecycle.request(email);
    expect(provider.requestRecovery).not.toHaveBeenCalled();
    expectLine('recovery.request', 'limited');
  });

  it('records an accepted recovery request without the address', async () => {
    const lifecycle = new BffRecoveryLifecycle(
      { revokeAll: jest.fn() } as never,
      { requestRecovery: jest.fn(async () => undefined) } as never,
      { validateProviderAccessToken: jest.fn() } as never,
      { allow: jest.fn(async () => true) },
    );
    await lifecycle.request(email);
    expectLine('recovery.request', 'accepted');
  });

  it('records a refused recovery completion', async () => {
    const lifecycle = new BffRecoveryLifecycle(
      { revokeAll: jest.fn() } as never,
      {
        verifyRecovery: jest.fn(async () => {
          throw new BadRequestException('Recovery could not be completed');
        }),
      } as never,
      { validateProviderAccessToken: jest.fn() } as never,
      { allow: jest.fn(async () => true) },
    );
    await expect(
      lifecycle.complete('hash-secret-1', 'pw-secret-1'),
    ).rejects.toThrow();
    expectLine('recovery.complete', 'refused');
  });

  it('records a denied TOTP code and a limited step-up with no user id', async () => {
    const principal = {
      sub: userId,
      userId,
      email,
      tenant_id: tenantId,
      role: 'authenticated',
      sessionId: 'provider-session',
      amr: [],
    };
    const provider = {
      listFactors: jest.fn(async () => [
        { id: 'factor-1', type: 'totp', status: 'verified' },
      ]),
      challengeFactor: jest.fn(async () => 'challenge-1'),
      verifyFactor: jest.fn(async () => {
        throw new UnauthorizedException('Verification code was not accepted');
      }),
      deleteFactor: jest.fn(),
      enrollTotp: jest.fn(),
      signOut: jest.fn(),
    };
    const store = {
      load: jest.fn(async () => ({
        binding: { userId, tenantId, sessionId: 'bff', generation: 0 },
        credentials: { accessToken: 'a', refreshToken: 'r' },
      })),
      claimRefresh: jest.fn(),
      finishRefresh: jest.fn(),
      failRefresh: jest.fn(),
      revoke: jest.fn(),
      revokeAll: jest.fn(),
    };
    const build = (allow: boolean) =>
      new BffMfaLifecycle(
        store as never,
        provider as never,
        { password: jest.fn() } as never,
        { validateProviderAccessToken: jest.fn() } as never,
        { authenticate: jest.fn(async () => principal) } as never,
        { idleMs: 1, absoluteMs: 1, refreshAttemptMs: 1 },
        () => Date.now(),
        { allow: jest.fn(async () => allow) },
      );
    await expect(build(true).challenge('handle', '424242')).rejects.toThrow(
      UnauthorizedException,
    );
    expectLine('mfa.challenge', 'denied');

    await expect(
      build(false).elevate('handle', 'pw-secret-1', '424242'),
    ).rejects.toThrow();
    expectLine('session.elevate', 'limited');
  });
});
