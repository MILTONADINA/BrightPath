import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  assertIdentityCapability,
  type IdentityCapability,
} from '../common/capabilities/identity.capabilities';
import { assertRequirementAdmitted } from './identity-requirement-gate';
import { Inject, Optional } from '@nestjs/common';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';

/**
 * Release gate + capability for invitation issue and revoke. Listed BEFORE
 * RecentReauthGuard on the route, so a disabled or ungranted operation is
 * refused before the step-up guard reads any session proof (FR-005, FR-025).
 */
function gate(
  context: ExecutionContext,
  capability: IdentityCapability,
  release: ReleaseAdmissionSet,
): boolean {
  const req = context.switchToHttp().getRequest<RoleScopedRequest>();
  assertRequirementAdmitted(
    'BP-INVITATION-ISSUE-001',
    release.admitted,
    release.cellOverrides,
  );
  assertIdentityCapability(req.authorizedRoles ?? [], capability);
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
    return gate(context, 'invitation.issue', this.release);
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
    return gate(context, 'invitation.revoke', this.release);
  }
}
