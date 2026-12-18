import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { assertRouteRequirementAdmitted } from './identity-route-admission.helper';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';

/**
 * Release gate of BP-IDENTITY-RECOVERY-ASSIST-001. First on the route, so a
 * runtime whose signed profile does not admit the requirement answers the
 * uniform disabled response before any capability, step-up or domain read
 * (INV-AUTHZ-154: the operation ships dark; no profile admits it yet).
 */
@Injectable()
export class RecoveryAssistGate implements CanActivate {
  constructor(
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    // INV-AUTHZ-190: the single runtime admission term, then the cells.
    assertRouteRequirementAdmitted(
      'BP-IDENTITY-RECOVERY-ASSIST-001',
      this.release,
      context,
    );
    return true;
  }
}
