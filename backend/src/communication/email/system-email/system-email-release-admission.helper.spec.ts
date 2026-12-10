/**
 * CTO-MAIL-ADMISSION-001: system email is a candidate binding only. Nothing
 * sends unless the release-authority gate admits BOTH the purpose and the
 * transport; every other outcome is the one closed refusal, so a caller can
 * never tell a disabled purpose from a missing gate or a gate fault.
 */
import { unregisteredRouteRefusal } from '../../../release-catalogue/adr007-unregistered-route.helper';
import {
  SYSTEM_EMAIL_CANDIDATE_BINDINGS,
  SystemEmailReleaseAdmission,
  systemEmailRecoveryBoundary,
  systemEmailSetupBoundary,
  systemEmailTransportBoundary,
  systemEmailVerificationBoundary,
} from './system-email-release-admission.helper';
import type { SystemEmailContext } from './system-email-boundary.types';

const REFUSAL = unregisteredRouteRefusal();
const context = (purpose: string) => ({ purpose }) as SystemEmailContext;

function gate(admit: (handler: unknown) => Promise<void> = async () => {}) {
  return { admitExecution: jest.fn(admit) };
}

async function refusalOf(work: Promise<unknown>) {
  return work.then(
    () => 'RESOLVED',
    (error: unknown) => error,
  );
}

describe('system-email candidate bindings', () => {
  it.each(SYSTEM_EMAIL_CANDIDATE_BINDINGS)(
    '$id is a registry key that refuses when called, never a delivery API',
    ({ handler }) => {
      expect(handler).toThrow(REFUSAL.constructor);
      expect(handler).toThrow(REFUSAL.message);
    },
  );

  it('declares exactly the four closed bindings', () => {
    expect(SYSTEM_EMAIL_CANDIDATE_BINDINGS.map((b) => b.id)).toEqual([
      'communication.system_email.resend',
      'communication.system_email.account_setup',
      'communication.system_email.password_recovery',
      'communication.system_email.verification',
    ]);
    expect(Object.isFrozen(SYSTEM_EMAIL_CANDIDATE_BINDINGS)).toBe(true);
  });
});

describe('SystemEmailReleaseAdmission.transportAdmitted', () => {
  it('is false when no release-authority gate is installed', async () => {
    await expect(
      new SystemEmailReleaseAdmission().transportAdmitted(),
    ).resolves.toBe(false);
  });

  it('is true only when the gate admits the transport binding', async () => {
    const installed = gate();

    await expect(
      new SystemEmailReleaseAdmission(installed).transportAdmitted(),
    ).resolves.toBe(true);

    expect(installed.admitExecution).toHaveBeenCalledWith(
      systemEmailTransportBoundary,
      {},
    );
  });

  it('is false when the gate refuses or faults', async () => {
    const installed = gate(async () => {
      throw new Error('profile not approved');
    });

    await expect(
      new SystemEmailReleaseAdmission(installed).transportAdmitted(),
    ).resolves.toBe(false);
  });
});

describe('SystemEmailReleaseAdmission.assertPurpose', () => {
  it.each([
    ['ACCOUNT_SETUP_LINK', systemEmailSetupBoundary],
    ['PASSWORD_RECOVERY_LINK', systemEmailRecoveryBoundary],
    ['ONBOARDING_VERIFICATION_CODE', systemEmailVerificationBoundary],
  ])(
    'admits %s only through its own binding and then the transport binding',
    async (purpose, handler) => {
      const installed = gate();
      const request = context(purpose);

      await expect(
        new SystemEmailReleaseAdmission(installed).assertPurpose(request, 'reserved-effect'),
      ).resolves.toBeUndefined();

      expect(installed.admitExecution.mock.calls).toEqual([
        [handler, request],
        [systemEmailTransportBoundary, { effectId: 'reserved-effect' }],
      ]);
    },
  );

  it('refuses every purpose when no gate is installed', async () => {
    const refusal = await refusalOf(
      new SystemEmailReleaseAdmission().assertPurpose(
        context('ACCOUNT_SETUP_LINK'),
      ),
    );

    expect(refusal).toEqual(REFUSAL);
  });

  it('refuses a purpose outside the first-release catalogue without consulting the gate', async () => {
    const installed = gate();

    const refusal = await refusalOf(
      new SystemEmailReleaseAdmission(installed).assertPurpose(
        context('SELF_SERVICE_SIGNUP_LINK'),
      ),
    );

    expect(refusal).toEqual(REFUSAL);
    expect(installed.admitExecution).not.toHaveBeenCalled();
  });

  it('gives a purpose the gate does not admit the same closed refusal, and never asks for the transport', async () => {
    const installed = gate(async () => {
      throw new Error('profile not approved');
    });

    const refusal = await refusalOf(
      new SystemEmailReleaseAdmission(installed).assertPurpose(
        context('PASSWORD_RECOVERY_LINK'),
      ),
    );

    expect(refusal).toEqual(REFUSAL);
    expect(installed.admitExecution).toHaveBeenCalledTimes(1);
  });

  it('refuses an admitted purpose when the transport itself is not admitted', async () => {
    const installed = gate(async (handler) => {
      if (handler === systemEmailTransportBoundary)
        throw new Error('transport not approved');
    });

    const refusal = await refusalOf(
      new SystemEmailReleaseAdmission(installed).assertPurpose(
        context('ACCOUNT_SETUP_LINK'),
        'reserved-effect',
      ),
    );

    expect(refusal).toEqual(REFUSAL);
    expect(installed.admitExecution).toHaveBeenCalledTimes(2);
  });
});
