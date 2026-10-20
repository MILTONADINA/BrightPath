import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/** Roles allowed to administer communication config (settings/permissions/approvals). */
export const COMM_ADMIN_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.SCHOOL_OWNER,
];

/** Roles that compose messages and therefore read the audience/recipient list. */
export const COMM_SENDER_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.SCHOOL_OWNER,
  UserRole.HOD,
  UserRole.TEACHER,
  UserRole.EXAM_OFFICER,
  UserRole.FINANCE,
];

export type CommAuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'READ';

/** Effective tenant is the JWT tenant — never a client-supplied value. */
export function commTenantOrThrow(req: {
  user?: { tenant_id?: string };
}): string {
  const tenantId = req.user?.tenant_id;
  if (!tenantId) throw new ForbiddenException('Missing tenant context');
  return tenantId;
}

export function auditComm(
  audit: AuditService,
  req: Request,
  action: CommAuditAction,
  resourceType: string,
  scope: string,
  id?: string,
): void {
  audit.log({
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
    action,
    resourceType,
    resourceId: id,
    changes: { scope },
  });
}
