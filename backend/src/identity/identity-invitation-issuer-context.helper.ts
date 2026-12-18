import { ForbiddenException } from '@nestjs/common';
import { requireTenantId } from '../common/require-tenant-id';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { InvitationIssueContext } from './identity-invitation-issue.helper';
import type { InvitationAcceptSession } from './identity-invitation-accept.helper';
import {
  assertRequestRequirementAdmitted,
  type IdentityReleaseList,
} from './identity-route-admission.helper';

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

/**
 * BP-INVITATION-ACCEPT-001 handler gate, then the accepting session. The
 * admission term is the single runtime term (INV-AUTHZ-190) read from this
 * request; the register cells stay deny-only. The request travels with the
 * session so the guardian-purpose re-check reads the same decision.
 */
export function invitationAcceptSession(
  req: RoleScopedRequest,
  release: IdentityReleaseList,
): InvitationAcceptSession {
  assertRequestRequirementAdmitted('BP-INVITATION-ACCEPT-001', release, req);
  const subjectId = req.user?.sub;
  if (!subjectId) throw new ForbiddenException('This action is not permitted.');
  return {
    subjectId,
    tenantId: req.user?.tenant_id ?? null,
    verifiedEmail: req.user?.email ?? null,
    now: new Date(),
    admission: req,
  };
}
