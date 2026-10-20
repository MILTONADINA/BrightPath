import { Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';

const logger = new Logger('PlatformAudit');

export function logPlatformUpdate(
  audit: AuditService,
  args: {
    tenantId: string;
    userId?: string;
    resourceType: string;
    resourceId: string;
    changes: Record<string, unknown>;
  },
): void {
  audit.log({
    tenantId: args.tenantId,
    userId: args.userId ?? null,
    action: 'UPDATE',
    resourceType: args.resourceType,
    resourceId: args.resourceId,
    changes: args.changes,
  });
}

/**
 * audit_logs.tenant_id is NOT NULL, so a tenant-less (platform-wide) row has no
 * audit sink. Say so loudly instead of coercing the tenant to ''. Narrows to
 * true when a tenant exists.
 */
function skipWithoutTenant(
  tenantId: string | null,
  resourceType: string,
  resourceId: string,
): tenantId is string {
  if (tenantId) return true;
  logger.warn(
    `Audit skipped: ${resourceType} ${resourceId} has no tenant; audit_logs.tenant_id is NOT NULL`,
  );
  return false;
}

export function logTenantUpdate(
  audit: AuditService,
  tenantId: string,
  changes: Record<string, unknown>,
  userId?: string,
): void {
  logPlatformUpdate(audit, {
    tenantId,
    userId,
    resourceType: 'Tenant',
    resourceId: tenantId,
    changes,
  });
}

export function logSupportTicketUpdate(
  audit: AuditService,
  tenantId: string | null,
  ticketId: string,
  changes: Record<string, unknown>,
  userId?: string,
): void {
  if (!skipWithoutTenant(tenantId, 'SupportTicket', ticketId)) return;
  logPlatformUpdate(audit, {
    tenantId,
    userId,
    resourceType: 'SupportTicket',
    resourceId: ticketId,
    changes,
  });
}

export function logSuccessfulScheduledJobUpdate(
  audit: AuditService,
  success: boolean | undefined,
  tenantId: string | null,
  jobId: string,
  changes: Record<string, unknown>,
  userId?: string,
): void {
  if (!success) return;
  if (!skipWithoutTenant(tenantId, 'ScheduledJob', jobId)) return;
  logPlatformUpdate(audit, {
    tenantId,
    userId,
    resourceType: 'ScheduledJob',
    resourceId: jobId,
    changes,
  });
}
