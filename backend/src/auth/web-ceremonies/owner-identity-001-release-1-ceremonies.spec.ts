/**
 * OWNER-IDENTITY-001 Option A: release 1 serves exactly password login,
 * recovery and initial password, invitation acceptance and TOTP
 * enrol/verify/replace/step-up through the BFF. Everything else keeps its
 * registered disabled-operation refusal.
 */
import { DomainException } from '../../common/errors/domain.exception';
import {
  ceremonyFlagsOn,
  isCeremonyRowAdmitted,
} from '../../auth-ceremonies/ceremony-catalogue';
import {
  ENABLED_PROVIDER_CEREMONIES,
  PROVIDER_CEREMONIES,
  RELEASE_1_WEB_CEREMONIES,
} from './ceremony-catalogue';
import { ProviderCeremonyFlow } from './provider-ceremony.helper';
import { MfaCeremonyController } from '../../auth-ceremonies/mfa-ceremony.controller';
import { WebSessionMfaCeremonyController } from './mfa-ceremony.controller';
import { ElevationCeremonyController } from './elevation-ceremony.controller';
import { RecoveryCeremonyController } from './recovery-ceremony.controller';

const ON = { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' };

describe('OWNER-IDENTITY-001 release-1 web ceremony catalogue', () => {
  it('BP-IDENTITY-PASSWORD-001 / BP-IDENTITY-RECOVERY-001 / BP-IDENTITY-MFA-001 the enabled set is exactly the decided one', () => {
    expect([...RELEASE_1_WEB_CEREMONIES].sort()).toEqual(
      [
        'ACCOUNT_SETUP',
        'ELEVATE',
        'MFA_ENROLL',
        'MFA_REPLACE',
        'MFA_VERIFY',
        'PASSWORD_LOGIN',
        'PASSWORD_RECOVERY',
      ].sort(),
    );
  });

  it('BP-IDENTITY-OAUTH-001 / BP-IDENTITY-PASSKEY-001 no provider ceremony (OAuth, passkey, magic link, OTP) is enabled', () => {
    for (const c of PROVIDER_CEREMONIES)
      expect(RELEASE_1_WEB_CEREMONIES.has(c)).toBe(false);
    expect(ENABLED_PROVIDER_CEREMONIES.size).toBe(0);
  });

  it.each(PROVIDER_CEREMONIES)(
    'BP-IDENTITY-OAUTH-001 disabled %s still refuses with the registered response under the shipped enabled set',
    async (ceremony) => {
      const begin = jest.fn();
      const flow = new ProviderCeremonyFlow({
        attempts: {
          begin,
          findByState: jest.fn(),
          invalidate: jest.fn(),
          invalidateFlight: jest.fn(),
          consume: jest.fn(),
        } as never,
        signals: { emit: jest.fn() },
        origin: 'https://portal.example.test',
        adapter: null,
        session: null,
      });
      const error = await flow
        .start(ceremony, '/portal', 'flight', 'https://portal.example.test')
        .catch((e) => e);
      expect(error).toBeInstanceOf(DomainException);
      expect((error as DomainException).code).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
      expect(begin).not.toHaveBeenCalled();
    },
  );

  it('BP-IDENTITY-MFA-001 feature-05 rows: password, recovery and MFA admitted only with both BFF switches on', () => {
    for (const row of [
      'BP-IDENTITY-PASSWORD-001',
      'BP-IDENTITY-RECOVERY-001',
      'BP-IDENTITY-MFA-001',
    ]) {
      expect(isCeremonyRowAdmitted(row, ON)).toBe(true);
      expect(isCeremonyRowAdmitted(row, {})).toBe(false);
    }
    expect(ceremonyFlagsOn({ ...ON, BFF_CEREMONIES_ENABLED: 'false' })).toBe(
      false,
    );
  });

  it.each([
    'BP-IDENTITY-OAUTH-001',
    'BP-IDENTITY-PASSKEY-001',
    'BP-IDENTITY-LINK-001',
    'BP-IDENTITY-UNLINK-001',
    'BP-IDENTITY-REPAIR-001',
    'BP-APPLICATION-SUBMIT-001',
    'BP-SUPPORT-EXCEPTIONAL-ACCESS-001',
    'BP-ACCOUNT-STATUS-001',
    'BP-ACCOUNT-CONTACT-001',
  ])('%s stays disabled even with every switch on', (row) => {
    expect(isCeremonyRowAdmitted(row, ON)).toBe(false);
  });

  it.each([
    [RecoveryCeremonyController, 'startRecovery'],
    [RecoveryCeremonyController, 'completeRecovery'],
    [RecoveryCeremonyController, 'completeSetup'],
    [WebSessionMfaCeremonyController, 'enroll'],
    [WebSessionMfaCeremonyController, 'verify'],
    [WebSessionMfaCeremonyController, 'replace'],
    [ElevationCeremonyController, 'elevate'],
    [MfaCeremonyController, 'enrol'],
    [MfaCeremonyController, 'challenge'],
  ] as const)(
    'every enabled ceremony endpoint is rate limited: %p %s',
    (cls, method) => {
      const handler = (cls.prototype as unknown as Record<string, object>)[
        method
      ];
      expect(handler).toBeDefined();
      const limit =
        Reflect.getMetadata('THROTTLER:LIMITlong', handler) ??
        Reflect.getMetadata('THROTTLER:LIMITlong', cls);
      expect(typeof limit).toBe('number');
      expect(limit).toBeLessThanOrEqual(10);
    },
  );
});
