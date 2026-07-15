import { AuditService } from '../audit/audit.service';

/**
 * Consistent audit entry for every grade mutation. create() logged to the audit
 * trail but update/publish/remove did not, so a grade could be altered, verified,
 * or deleted with no record — the exact tampering an audit trail exists to catch.
 * All grade write paths now route through this so the trail is complete.
 */
type GradeAuditAction = 'CREATE' | 'UPDATE' | 'DELETE';

export function logGradeMutation(
  audit: AuditService,
  tenantId: string,
  userId: string | undefined,
  action: GradeAuditAction,
  resourceId: string,
  changes: Record<string, unknown>,
): void {
  audit.log({
    tenantId,
    userId: userId ?? '',
    action,
    resourceType: 'Grade',
    resourceId,
    changes,
  });
}
