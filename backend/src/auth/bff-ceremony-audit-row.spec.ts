import { ForbiddenException, Logger } from '@nestjs/common';
import type { AuditLogParams } from '../audit/audit-log.types';
import {
  CeremonyAudit,
  ceremonySubjectHash,
} from './bff-ceremony-audit.helper';
import { BffMfaLifecycle } from './bff-mfa.helper';
import { BffRecoveryLifecycle } from './bff-recovery.helper';

/**
 * Item 7 (fix round 2): every ceremony event also writes one audit row through
 * the audit service. The row carries a keyed subject hash and no secret.
 */

const KEY = 'test-subject-key';
const USER = '20000000-0000-4000-8000-0000000000d1';
const TENANT = '30000000-0000-4000-8000-0000000000d1';
const EMAIL = 'secret.person@school.example';
const CODE = '424242';
const PASSWORD = 'Correct-Horse-42!';
const ACCESS = 'secret-access-token-value';
const NOW = Date.UTC(2026, 10, 10, 9, 0, 0);

type Writer = { logAwait: jest.Mock<Promise<void>, [AuditLogParams]> };

function writer(): Writer {
  return {
    logAwait: jest.fn<Promise<void>, [AuditLogParams]>(async () => undefined),
  };
}

function rows(w: Writer): string {
  return JSON.stringify(w.logAwait.mock.calls);
}

function principal(tenant: string | null = TENANT) {
  return {
    sub: USER,
    userId: USER,
    email: EMAIL,
    tenant_id: tenant,
    role: 'authenticated',
    sessionId: 'provider-session',
    amr: [
      { method: 'password', timestamp: Math.floor(NOW / 1000) },
      { method: 'totp', timestamp: Math.floor(NOW / 1000) },
    ],
  };
}

beforeEach(() => {
  jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ceremony audit rows (fix round 2, item 7)', () => {
  it('writes one accepted row with a keyed subject hash, not the user id', async () => {
    const w = writer();
    const audit = new CeremonyAudit(w, () => KEY);

    await audit.run('mfa.challenge', async (bind) => {
      bind({ tenantId: TENANT, userId: USER });
      return 'ok';
    });

    expect(w.logAwait).toHaveBeenCalledTimes(1);
    expect(w.logAwait).toHaveBeenCalledWith({
      tenantId: TENANT,
      userId: null,
      action: 'UPDATE',
      resourceType: 'auth_ceremony',
      changes: {
        event: 'mfa.challenge',
        outcome: 'accepted',
        subject: ceremonySubjectHash(USER, KEY),
      },
    });
    expect(rows(w)).not.toContain(USER);
  });

  it('records a refusal with its coded outcome and rethrows it', async () => {
    const w = writer();
    const audit = new CeremonyAudit(w, () => KEY);

    await expect(
      audit.run('session.elevate', async (bind) => {
        bind({ tenantId: TENANT, userId: USER });
        throw new ForbiddenException('nope');
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(w.logAwait).toHaveBeenCalledTimes(1);
    expect(w.logAwait.mock.calls[0][0].changes).toMatchObject({
      event: 'session.elevate',
      outcome: 'denied',
    });
  });

  it('writes no row while the tenant is unbound or the subject key is absent', async () => {
    const w = writer();
    await new CeremonyAudit(w, () => KEY).run('mfa.enroll', async () => 'x');
    await new CeremonyAudit(w, () => KEY).run('mfa.enroll', async (bind) => {
      bind({ tenantId: null, userId: USER });
      return 'x';
    });
    await new CeremonyAudit(w, () => undefined).run(
      'mfa.enroll',
      async (bind) => {
        bind({ tenantId: TENANT, userId: USER });
        return 'x';
      },
    );

    expect(w.logAwait).not.toHaveBeenCalled();
  });

  it('keeps the audit write best-effort: a failing writer never changes the outcome', async () => {
    const w = writer();
    w.logAwait.mockRejectedValueOnce(new Error('db down'));
    const audit = new CeremonyAudit(w, () => KEY);

    await expect(
      audit.run('mfa.enroll', async (bind) => {
        bind({ tenantId: TENANT, userId: USER });
        return 'enrolled';
      }),
    ).resolves.toBe('enrolled');
  });

  it('MFA challenge row carries no code, token, email or user id', async () => {
    const w = writer();
    const audit = new CeremonyAudit(w, () => KEY);
    const authenticate = jest.fn(async () => principal());
    const provider = {
      listFactors: jest.fn(async () => [
        { id: 'factor-1', type: 'totp', status: 'verified' },
      ]),
      challengeFactor: jest.fn(async () => 'challenge-1'),
      verifyFactor: jest.fn(async () => ({
        accessToken: ACCESS,
        refreshToken: 'secret-refresh-value',
      })),
    };
    const store = {
      load: jest.fn(async () => ({
        credentials: { accessToken: 'old-access', refreshToken: 'old-r' },
      })),
      claimRefresh: jest.fn(async () => ({
        absoluteExpiresAt: new Date(NOW + 3_600_000),
      })),
      finishRefresh: jest.fn(async () => ({ handle: 'new-handle' })),
      failRefresh: jest.fn(async () => true),
      revoke: jest.fn(async () => true),
      revokeAll: jest.fn(async () => undefined),
    };
    const lifecycle = new BffMfaLifecycle(
      store as never,
      provider as never,
      {} as never,
      {} as never,
      { authenticate } as never,
      { idleMs: 60_000, absoluteMs: 3_600_000, refreshAttemptMs: 30_000 },
      () => NOW,
      { allow: jest.fn(async () => true) },
      audit,
    );

    await lifecycle.challenge('handle', CODE);

    expect(w.logAwait).toHaveBeenCalledTimes(1);
    const payload = rows(w);
    expect(payload).toContain('mfa.challenge');
    for (const secret of [CODE, ACCESS, 'secret-refresh-value', EMAIL, USER])
      expect(payload).not.toContain(secret);
  });

  it('recovery completion binds the tenant from the verified principal and never the password', async () => {
    const w = writer();
    const audit = new CeremonyAudit(w, () => KEY);
    const lifecycle = new BffRecoveryLifecycle(
      { revokeAll: jest.fn(async () => undefined) } as never,
      {
        verifyRecovery: jest.fn(async () => ({
          accessToken: ACCESS,
          refreshToken: 'r',
        })),
        updatePassword: jest.fn(async () => undefined),
        signOutGlobal: jest.fn(async () => undefined),
        requestRecovery: jest.fn(),
      } as never,
      {
        validateProviderAccessToken: jest.fn(async () => ({
          userId: USER,
          tenant_id: TENANT,
        })),
      } as never,
      { allow: jest.fn(async () => true) },
      audit,
    );

    await lifecycle.complete('token-hash', PASSWORD);

    expect(w.logAwait).toHaveBeenCalledTimes(1);
    expect(w.logAwait.mock.calls[0][0]).toMatchObject({
      tenantId: TENANT,
      changes: { event: 'recovery.complete', outcome: 'accepted' },
    });
    const payload = rows(w);
    for (const secret of [PASSWORD, ACCESS, 'token-hash', USER])
      expect(payload).not.toContain(secret);
  });
});
