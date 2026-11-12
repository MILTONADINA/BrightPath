import { AuditService } from '../audit/audit.service';
import { UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { counselingAuditFact } from './counseling-audit-fact.helper';
import { COUNSELING_CAPABILITY } from './counseling-capability.service';

interface CounselingAuditRequest {
  user?: { sub?: string; tenant_id?: string };
}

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
  req: CounselingAuditRequest,
  resourceType: string,
  action: AuditAction,
  scope: string,
  id?: string,
): void {
  audit.log({
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
    action,
    resourceType,
    resourceId: id,
    changes: counselingAuditFact({
      category:
        resourceType === 'WelfareRecord'
          ? 'welfare'
          : scope === 'statistics'
            ? 'statistics'
            : 'session',
      scope,
      purpose:
        resourceType === 'WelfareRecord'
          ? action === 'READ'
            ? COUNSELING_CAPABILITY.WELFARE_READ
            : COUNSELING_CAPABILITY.WELFARE_WRITE
          : scope === 'statistics'
            ? COUNSELING_CAPABILITY.STATISTICS_READ
            : action === 'READ'
              ? COUNSELING_CAPABILITY.SESSION_READ
              : COUNSELING_CAPABILITY.SESSION_WRITE,
    }),
  });
}

export function auditCounseling(
  audit: AuditService,
  req: CounselingAuditRequest,
  action: AuditAction,
  scope: string,
  id?: string,
): void {
  auditResource(audit, req, 'CounselingSession', action, scope, id);
}

export function auditWelfare(
  audit: AuditService,
  req: CounselingAuditRequest,
  action: AuditAction,
  scope: string,
  id?: string,
): void {
  auditResource(audit, req, 'WelfareRecord', action, scope, id);
}
