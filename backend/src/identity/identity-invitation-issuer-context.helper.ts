import { ForbiddenException } from '@nestjs/common';
import { requireTenantId } from '../common/require-tenant-id';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { InvitationIssueContext } from './identity-invitation-issue.helper';

/**
 * FR-001: the inviter, tenant and school scope of an invitation come only from
 * the verified session, never from a body, query or header.
 */
export function invitationIssuerContext(
  req: RoleScopedRequest,
): InvitationIssueContext {
  const tenantId = requireTenantId(req.user?.tenant_id);
  const actorUserId = req.user?.sub ?? req.user?.userId ?? null;
  if (!actorUserId || !req.organizationScope) {
    throw new ForbiddenException('This action is not permitted.');
  }
  return {
    tenantId,
    actorUserId,
    scope: req.organizationScope,
    now: new Date(),
  };
}
