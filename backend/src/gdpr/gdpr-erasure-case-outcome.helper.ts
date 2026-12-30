import { Prisma } from '@prisma/client';
import {
  approvedErasureCase,
  assertNoErasureLegalHold,
  type HoldReader,
} from './gdpr-erasure-case.guard';
import { erasureAuditDescription } from './gdpr-erasure-outcome.helper';
import { emptyErasureCounts } from './gdpr-membership-release.helper';
import type { GdprActorContext } from './gdpr-subject-organization.guard';

type ErasureCounts = ReturnType<typeof emptyErasureCounts>;

/** The completion fact of an erasure; one per fulfilled case. */
export const ERASURE_COMPLETED_EVENT = 'data_erasure_completed';

type CaseOutcomeTx = Pick<
  Prisma.TransactionClient,
  '$queryRaw' | 'security_audit_events'
>;

/**
 * Feature 83 (features/feature-83-security-privacy-telemetry.md, Failure Modes):
 * "Lost response on decision | Idempotent replay | Same decision" and "Partial
 * write across stores | ... | Resume from work items; no double delete".
 *
 * The recorded outcome of a fulfilled erasure case, not a recount, is the
 * source of truth. A recount cannot be truthful: the first run anonymises the
 * learner rows (students.profile_id is nulled), so a second run finds no
 * learner and would report clinical_history 0 and drop the restriction clause
 * while the visits stay restricted (finding C1,
 * docs/evidence/gdpr-clinical-erasure-verification-20261128.md).
 *
 * So the completion audit row is written INSIDE the erasure transaction
 * ("Audit writes are atomic with the mutation (BP-AUDIT-ATOMICITY-001)"),
 * carries the case id and the counts, and a later run of the same case
 * returns those counts and writes nothing.
 */

/**
 * Admit a run of `caseId` (an approved ERASURE case for this subject, in the
 * caller's scope; gdpr-erasure-case.guard) and return the outcome recorded when
 * it was fulfilled, or null when this run is to fulfil it. The case row is
 * locked first, so a concurrent twin waits and then sees the record. A run that
 * would erase is refused while a legal hold covers the subject; a replay erases
 * nothing and is not.
 */
export async function admitErasureCase(
  tx: CaseOutcomeTx &
    HoldReader &
    Pick<Prisma.TransactionClient, 'rights_cases'>,
  tenantId: string,
  subjectUserId: string,
  caseId: string,
  actor?: GdprActorContext,
): Promise<ErasureCounts | null> {
  await lockErasureCase(tx, tenantId, caseId);
  const approved = await approvedErasureCase(
    tx,
    tenantId,
    subjectUserId,
    caseId,
    actor,
  );
  const recorded = await recordedErasureCounts(
    tx,
    tenantId,
    caseId,
    subjectUserId,
  );
  if (!recorded) {
    await assertNoErasureLegalHold(tx, tenantId, subjectUserId, approved);
  }
  return recorded;
}

/** Serialise runs of one case: a concurrent twin waits, then sees the record. */
export async function lockErasureCase(
  tx: CaseOutcomeTx,
  tenantId: string,
  caseId: string,
): Promise<void> {
  await tx.$queryRaw(Prisma.sql`
    SELECT id FROM public.rights_cases
     WHERE id = ${caseId}::uuid AND tenant_id = ${tenantId}::uuid
       FOR UPDATE
  `);
}

/** The counts recorded when this case was fulfilled, or null if it was not. */
export async function recordedErasureCounts(
  tx: CaseOutcomeTx,
  tenantId: string,
  caseId: string,
  subjectUserId: string,
): Promise<ErasureCounts | null> {
  const row = await tx.security_audit_events.findFirst({
    where: {
      tenant_id: tenantId,
      user_id: subjectUserId,
      event_type: ERASURE_COMPLETED_EVENT,
      metadata: { path: ['rights_case_id'], equals: caseId },
    },
    select: { metadata: true },
    orderBy: { created_at: 'asc' },
  });
  if (!row) return null;
  return parseRecordedCounts(row.metadata);
}

/** Fail closed: an unreadable record is never replaced by a recount. */
export function parseRecordedCounts(metadata: Prisma.JsonValue): ErasureCounts {
  const recorded =
    metadata && typeof metadata === 'object' && !Array.isArray(metadata)
      ? metadata.erasure_counts
      : undefined;
  const source: Prisma.JsonObject =
    recorded && typeof recorded === 'object' && !Array.isArray(recorded)
      ? recorded
      : {};
  const counts = emptyErasureCounts();
  for (const key of Object.keys(counts) as Array<keyof ErasureCounts>) {
    const value = source[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw new Error('The recorded erasure outcome is unreadable');
    }
    counts[key] = value;
  }
  return counts;
}

/** The completion fact, in the erasure transaction, keyed by its case. */
export async function recordErasureCompletion(
  tx: CaseOutcomeTx,
  fact: {
    tenantId: string;
    userId: string;
    caseId: string;
    reason: string | null;
    counts: ErasureCounts;
  },
): Promise<void> {
  await tx.security_audit_events.create({
    data: {
      tenant_id: fact.tenantId,
      user_id: fact.userId,
      event_type: ERASURE_COMPLETED_EVENT,
      severity: 'high',
      description: erasureAuditDescription(fact.reason, fact.counts),
      metadata: { rights_case_id: fact.caseId, erasure_counts: fact.counts },
      resolved: true,
    },
  });
}
