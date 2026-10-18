import { AuditService } from '../audit/audit.service';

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
  ticketId: string,
  changes: Record<string, unknown>,
  userId?: string,
): void {
  logPlatformUpdate(audit, {
    tenantId: '',
    userId,
    resourceType: 'SupportTicket',
    resourceId: ticketId,
    changes,
  });
}

export function logSuccessfulScheduledJobUpdate(
  audit: AuditService,
  success: boolean | undefined,
  jobId: string,
  changes: Record<string, unknown>,
  userId?: string,
): void {
  if (!success) return;
  logPlatformUpdate(audit, {
    tenantId: '',
    userId,
    resourceType: 'ScheduledJob',
    resourceId: jobId,
    changes,
  });
}
