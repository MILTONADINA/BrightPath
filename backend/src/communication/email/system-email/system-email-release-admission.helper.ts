/** CTO-MAIL-ADMISSION-001: candidate bindings, not an activation or ADR signature. */
import { Inject, Injectable, Optional } from '@nestjs/common';
import { ReleaseAuthorityGate } from '../../../release-authority/release-authority-gate.service';
import { unregisteredRouteRefusal } from '../../../release-catalogue/adr007-unregistered-route.helper';
import type { SystemEmailContext } from './system-email-boundary.types';
/** Opaque compiled registry keys, not callable delivery APIs or source authority. */
export function systemEmailTransportBoundary(): never {
  throw unregisteredRouteRefusal();
}
export function systemEmailSetupBoundary(): never {
  throw unregisteredRouteRefusal();
}
export function systemEmailRecoveryBoundary(): never {
  throw unregisteredRouteRefusal();
}
export function systemEmailVerificationBoundary(): never {
  throw unregisteredRouteRefusal();
}

export const SYSTEM_EMAIL_CANDIDATE_BINDINGS = Object.freeze([
  {
    handler: systemEmailTransportBoundary,
    id: 'communication.system_email.resend',
  },
  {
    handler: systemEmailSetupBoundary,
    id: 'communication.system_email.account_setup',
  },
  {
    handler: systemEmailRecoveryBoundary,
    id: 'communication.system_email.password_recovery',
  },
  {
    handler: systemEmailVerificationBoundary,
    id: 'communication.system_email.verification',
  },
]);

/** No environment flag can install a definition or admit its signed profile. */
@Injectable()
export class SystemEmailReleaseAdmission {
  constructor(
    @Optional()
    @Inject(ReleaseAuthorityGate)
    private readonly gate?: Pick<ReleaseAuthorityGate, 'admitExecution'>,
  ) {}

  async transportAdmitted(): Promise<boolean> {
    try {
      if (!this.gate) return false;
      await this.gate.admitExecution(systemEmailTransportBoundary, {});
      return true;
    } catch {
      return false;
    }
  }

  async assertPurpose(context: SystemEmailContext): Promise<void> {
    const handler =
      context.purpose === 'ACCOUNT_SETUP_LINK'
        ? systemEmailSetupBoundary
        : context.purpose === 'PASSWORD_RECOVERY_LINK'
          ? systemEmailRecoveryBoundary
          : context.purpose === 'ONBOARDING_VERIFICATION_CODE'
            ? systemEmailVerificationBoundary
            : null;
    // Self-service signup/resume is not an enabled first-release ceremony.
    if (!this.gate || !handler) throw unregisteredRouteRefusal();
    try {
      await this.gate.admitExecution(handler, context);
      if (!(await this.transportAdmitted())) throw unregisteredRouteRefusal();
    } catch {
      throw unregisteredRouteRefusal();
    }
  }
}
