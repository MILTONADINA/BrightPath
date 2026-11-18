import {
  APPROVED_ELEVATION_RECOVERIES,
  checkFactorEnrolmentBinding,
  resolveElevationPath,
  type FactorEnrolmentBinding,
} from './elevation-fallback.policy';
import { proofMethodCreatesElevation } from './session-elevation.policy';
import { SessionElevationStore } from './session-elevation.store';

describe('FR-010 deny without weaker fallback; enrolment bound to exact session', () => {
  it('requires password + TOTP when the strong factor is available', () => {
    expect(
      resolveElevationPath({
        purpose: 'ROLE_GRANT',
        principalId: 'u1',
        risk: 'HIGH',
        strongFactorAvailable: true,
      }),
    ).toEqual({ outcome: 'REQUIRE', method: 'PASSWORD_TOTP' });
  });

  it('denies when the strong factor is unavailable and no recovery is approved', () => {
    expect(APPROVED_ELEVATION_RECOVERIES).toHaveLength(0);
    expect(
      resolveElevationPath({
        purpose: 'ROLE_GRANT',
        principalId: 'u1',
        risk: 'HIGH',
        strongFactorAvailable: false,
      }),
    ).toEqual({ outcome: 'DENY', reason: 'STRONG_FACTOR_UNAVAILABLE' });
  });

  it('SMS, email, notification and biometric are never a fallback even if listed', () => {
    for (const path of [
      'SMS_OTP',
      'EMAIL_OTP',
      'NOTIFICATION_ACCEPT',
      'BIOMETRIC_LOCAL',
    ]) {
      expect(
        resolveElevationPath({
          purpose: 'ROLE_GRANT',
          principalId: 'u1',
          risk: 'STANDARD',
          strongFactorAvailable: false,
          approved: [
            {
              purpose: 'ROLE_GRANT',
              principalId: 'u1',
              risk: 'STANDARD',
              path,
            },
          ],
        }),
      ).toMatchObject({ outcome: 'DENY' });
    }
  });

  it('an approved recovery applies only to its exact purpose, principal and risk', () => {
    const approved = [
      {
        purpose: 'ROLE_GRANT' as const,
        principalId: 'u1',
        risk: 'HIGH' as const,
        path: 'OPERATOR_RESET',
      },
    ];
    const ask = (over: object) =>
      resolveElevationPath({
        purpose: 'ROLE_GRANT',
        principalId: 'u1',
        risk: 'HIGH',
        strongFactorAvailable: false,
        approved,
        ...over,
      });
    expect(ask({})).toEqual({ outcome: 'RECOVERY', path: 'OPERATOR_RESET' });
    expect(ask({ purpose: 'TENANT_LIFECYCLE' })).toMatchObject({
      outcome: 'DENY',
    });
    expect(ask({ principalId: 'u2' })).toMatchObject({ outcome: 'DENY' });
    expect(ask({ risk: 'STANDARD' })).toMatchObject({ outcome: 'DENY' });
  });

  describe('factor enrolment cannot be swapped across browser, subject or tenant', () => {
    const started: FactorEnrolmentBinding = {
      userId: 'u1',
      tenantId: 't1',
      sessionId: 's1',
      sessionGeneration: 1,
      handleDigest: 'k1:digest-a',
    };
    it.each([
      [{ handleDigest: 'k1:digest-b' }, 'BROWSER_SWAPPED'],
      [{ userId: 'u2' }, 'SUBJECT_SWAPPED'],
      [{ tenantId: 't2' }, 'TENANT_SWAPPED'],
      [{ sessionGeneration: 2 }, 'STALE_SESSION'],
      [{ sessionId: 's9' }, 'STALE_SESSION'],
    ])('%o is denied as %s', (change, reason) => {
      expect(
        checkFactorEnrolmentBinding(started, { ...started, ...change }),
      ).toEqual({
        bound: false,
        reason,
      });
    });
    it('the exact binding completes', () => {
      expect(checkFactorEnrolmentBinding(started, { ...started })).toEqual({
        bound: true,
      });
    });
  });

  it('local biometric success never creates server elevation', async () => {
    expect(proofMethodCreatesElevation('BIOMETRIC_LOCAL')).toBe(false);
    const prisma = { $transaction: jest.fn() };
    const store = new SessionElevationStore(prisma as never);
    await expect(
      store.grant(
        { tenantId: 't1', userId: 'u1', sessionId: 's1', sessionGeneration: 1 },
        'ROLE_GRANT',
        { id: 'f1', version: 1 },
        'BIOMETRIC_LOCAL',
      ),
    ).rejects.toThrow();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
