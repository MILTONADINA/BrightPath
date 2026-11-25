import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { assertRequirementAdmitted } from './identity-requirement-gate';
import { Inject, Optional } from '@nestjs/common';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';

/**
 * Release gate for invitation issue and revoke. Listed first on the route, so
 * a disabled operation is refused before the role-grant capability
 * (SchoolCapabilityGuard, OWNER-GRANT-001) and before the step-up guard reads
 * any session proof (FR-005, FR-025).
 */
function gate(
  _context: ExecutionContext,
  release: ReleaseAdmissionSet,
): boolean {
  assertRequirementAdmitted(
    'BP-INVITATION-ISSUE-001',
    release.admitted,
    release.cellOverrides,
  );
  return true;
}

@Injectable()
export class InvitationIssueGate implements CanActivate {
  constructor(
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}
  canActivate(context: ExecutionContext): boolean {
    return gate(context, this.release);
  }
}

@Injectable()
export class InvitationRevokeGate implements CanActivate {
  constructor(
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}
  canActivate(context: ExecutionContext): boolean {
    return gate(context, this.release);
  }
}
