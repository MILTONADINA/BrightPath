import type { Prisma } from '@prisma/client';

export interface AuditLogParams {
  /** audit_logs.tenant_id is NOT NULL + FK (20260324000001); never null. */
  tenantId: string;
  /** null only when the acting user is genuinely absent (system/platform writes). */
  userId: string | null;
  // READ supports access auditing for sensitive PII (e.g. medical records),
  // where merely viewing a record is itself an auditable event.
  // A committed workflow transition is named by its contract entry's
  // registered audit event (feature 94), never by a generic verb.
  action:
    | 'CREATE'
    | 'UPDATE'
    | 'DELETE'
    | 'READ'
    | 'workflow.transition.committed';
  resourceType: string;
  // Optional: tenant-wide reads (list endpoints) have no single resource id.
  resourceId?: string;
  /**
   * The school the fact belongs to, when the writer knows it (school-scoped
   * search matches on it). Omit when unknown: the row keeps school_id NULL and
   * is not visible to a school-administrator search.
   */
  schoolId?: string;
  changes?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Write options for {@link AuditService.logAwait}. Both mean the audit row is
 * part of the mutation it records: a failure is thrown, not swallowed.
 * `tx` also writes the row inside the caller's transaction.
 */
export interface AuditWriteOptions {
  tx?: Prisma.TransactionClient;
  failClosed?: boolean;
}
