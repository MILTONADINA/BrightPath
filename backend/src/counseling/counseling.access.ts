import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { UserRole } from '../auth/roles.decorator';

/** Roles allowed to read/write counseling + welfare data. */
export const COUNSELING_ROLES = [
  UserRole.ADMIN,
  UserRole.COUNSELOR,
  UserRole.PRINCIPAL,
  UserRole.SENIOR_MASTER,
];

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'READ';

/**
 * Confidential counseling/welfare PII is access-logged for the data-privacy
 * trail. tenant_id/userId are taken from the verified JWT, never the body.
 */
function auditResource(
  audit: AuditService,
  req: Request,
  resourceType: string,
  action: AuditAction,
  scope: string,
  id?: string,
): void {
  audit.log({
    tenantId: req.user?.tenant_id ?? '',
    userId: req.user?.sub ?? '',
    action,
    resourceType,
    resourceId: id,
    changes: { scope },
  });
}

export function auditCounseling(
  audit: AuditService,
  req: Request,
  action: AuditAction,
  scope: string,
  id?: string,
): void {
  auditResource(audit, req, 'CounselingSession', action, scope, id);
}

export function auditWelfare(
  audit: AuditService,
  req: Request,
  action: AuditAction,
  scope: string,
  id?: string,
): void {
  auditResource(audit, req, 'WelfareRecord', action, scope, id);
}
