import { Prisma } from '@prisma/client';
import { AuditLogParams } from '../audit/audit-log.types';
import type { AdmissionsAuditWriter } from './admissions-audit-writer.port';

/** An admissions fact always names its resource and its school. */
export type AdmissionFact = AuditLogParams & {
  resourceId: string;
  schoolId: string;
};

/**
 * FR-021 (BP-CAND-0200). Commit the audit fact and the outbox fact of one
 * transition inside the caller's transaction, so the state, its idempotency row,
 * the audit row and the outbox row all commit or all roll back. A failed audit or
 * outbox write throws and the transition fails closed.
 *
 * The outbox row carries the resource id, the school and the audit `changes`
 * (state names and version numbers only); it never carries applicant identity,
 * contact data or evidence content (FR-020). It starts PENDING: delivering it is
 * external work, so an unconfirmed delivery is never an admission outcome. The
 * (aggregate, event) unique key means a transition writes its fact once.
 */
export async function recordAdmissionFact(
  tx: Prisma.TransactionClient,
  audit: AdmissionsAuditWriter,
  fact: AdmissionFact,
  eventType: string,
): Promise<void> {
  await audit.logAwait(fact, { tx });
  await tx.admission_outbox.create({
    data: {
      tenant_id: fact.tenantId,
      organization_id: fact.schoolId,
      event_type: eventType,
      aggregate_type: fact.resourceType,
      aggregate_id: fact.resourceId,
      payload: (fact.changes ?? {}) as Prisma.InputJsonObject,
    },
  });
}
