import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  assertIdentityCapability,
  type IdentityCapability,
} from '../common/capabilities/identity.capabilities';
import { assertRequirementAdmitted } from './identity-requirement-gate';

/**
 * Release gate + capability for invitation issue and revoke. Listed BEFORE
 * RecentReauthGuard on the route, so a disabled or ungranted operation is
 * refused before the step-up guard reads any session proof (FR-005, FR-025).
 */
function gate(
  context: ExecutionContext,
  capability: IdentityCapability,
): boolean {
  const req = context.switchToHttp().getRequest<RoleScopedRequest>();
  assertRequirementAdmitted('BP-INVITATION-ISSUE-001');
  assertIdentityCapability(req.authorizedRoles ?? [], capability);
  return true;
}

@Injectable()
export class InvitationIssueGate implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    return gate(context, 'invitation.issue');
  }
}

@Injectable()
export class InvitationRevokeGate implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    return gate(context, 'invitation.revoke');
  }
}
