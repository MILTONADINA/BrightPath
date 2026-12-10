/** CTO-MAIL-ADMISSION-001: candidate bindings, not an activation or ADR signature. */
import { Inject, Injectable, Optional } from '@nestjs/common';
import { ReleaseAuthorityGate } from '../../../release-authority/release-authority-gate.service';
import { unregisteredRouteRefusal } from '../../../release-catalogue/adr007-unregistered-route.helper';
import type { SystemEmailContext } from './system-email-boundary.types';
import { RELEASE_AUTHORITY_BOOT, type ReleaseAuthorityBootSource } from '../../../release-authority/release-authority-gate.helper';
import { verifiedPracticeMailRuntime } from './system-email-transport-configuration.helper';
import {
  systemEmailTransportBoundary,
  systemEmailSetupBoundary,
  systemEmailRecoveryBoundary,
  systemEmailVerificationBoundary,
} from './system-email-bindings';
export {
  systemEmailTransportBoundary,
  systemEmailSetupBoundary,
  systemEmailRecoveryBoundary,
  systemEmailVerificationBoundary,
} from './system-email-bindings';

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
    @Optional() @Inject(RELEASE_AUTHORITY_BOOT)
    private readonly boot?: ReleaseAuthorityBootSource,
  ) {}

  async transportAdmitted(context: object = {}): Promise<boolean> {
    try {
      if (!this.gate) return false;
      await this.gate.admitExecution(systemEmailTransportBoundary, context);
      return true;
    } catch {
      return false;
    }
  }

  practiceTransport(): boolean {
    return verifiedPracticeMailRuntime(this.boot, process.env);
  }

  async purposeAdmitted(context?: SystemEmailContext): Promise<boolean> {
    if (!context) return false;
    try { await this.assertPurpose(context); return true; } catch { return false; }
  }

  async assertPurpose(context: SystemEmailContext, effectId?: string): Promise<void> {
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
      // Transport is rechecked again with the exact reserved effect immediately
      // before initiation; the pre-reservation check is only purpose authority.
      if (effectId && !(await this.transportAdmitted({ effectId })))
        throw unregisteredRouteRefusal();
    } catch {
      throw unregisteredRouteRefusal();
    }
  }
}
