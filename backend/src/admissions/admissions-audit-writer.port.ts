import type { Prisma } from '@prisma/client';
import type { AuditLogParams } from '../audit/audit-log.types';

/**
 * The one audit act the admissions publishers need: persist a fact inside the
 * caller's transaction. Narrow on purpose, so a route that writes a fact does
 * not import the audit service, which also reads and pages the trail
 * (INV-VERIFY-202). The module binds it to AuditService.
 */
export interface AdmissionsAuditWriter {
  logAwait(
    params: AuditLogParams,
    opts?: { tx?: Prisma.TransactionClient },
  ): Promise<void>;
}

export const ADMISSIONS_AUDIT_WRITER = Symbol('ADMISSIONS_AUDIT_WRITER');
