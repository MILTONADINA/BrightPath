import type { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { assertTenantSeatAvailable } from '../entitlements/tenant-seat-quota.helper';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';

/** A validated learner row, ready for the commit phase. */
export interface PreparedLearnerRow {
  row: number;
  intentId: string;
  payloadDigest: string;
  firstName: string;
  lastName: string;
  admissionNumber: string;
  gender: string;
  dateOfBirth: Date;
  enrollmentDate: Date;
}

export type LearnerRefusalReason =
  'intent_conflict' | 'admission_number_taken' | 'seat_quota_exhausted';

export type LearnerOnboardingOutcome =
  | { row: number; intent_id: string; outcome: 'created'; student_id: string }
  | {
      row: number;
      intent_id: string;
      outcome: 'already_recorded';
      student_id: string;
    }
  | {
      row: number;
      intent_id: string;
      outcome: 'refused';
      reason: LearnerRefusalReason;
    };

export interface PriorLearnerIntent {
  payload_digest: string;
  student_id: string;
}

/**
 * The decision for one item, without I/O. An intent already recorded with the
 * same payload is `already_recorded` (restart after a lost response: no second
 * learner). A recorded intent with different data is refused. A new intent
 * whose admission number a live learner holds is refused. Otherwise the item
 * is `create`, subject to the seat quota in the writer.
 */
export function decideLearnerOnboardingItem(
  item: PreparedLearnerRow,
  prior: PriorLearnerIntent | undefined,
  admissionTaken: boolean,
): { kind: 'outcome'; outcome: LearnerOnboardingOutcome } | { kind: 'create' } {
  if (prior) {
    const outcome: LearnerOnboardingOutcome =
      prior.payload_digest === item.payloadDigest
        ? {
            row: item.row,
            intent_id: item.intentId,
            outcome: 'already_recorded',
            student_id: prior.student_id,
          }
        : refused(item, 'intent_conflict');
    return { kind: 'outcome', outcome };
  }
  if (admissionTaken) {
    return {
      kind: 'outcome',
      outcome: refused(item, 'admission_number_taken'),
    };
  }
  return { kind: 'create' };
}

export interface LearnerOnboardingChunkContext {
  items: PreparedLearnerRow[];
  tenantId: string;
  organizationId: string;
  userId: string;
}

/**
 * One bounded chunk of a learner onboarding batch, run in its own Serializable
 * transaction. Each item gets one outcome, decided by
 * {@link decideLearnerOnboardingItem}, or is refused when the tenant's seat
 * quota is full. A refusal writes nothing for that item and does not abort the
 * chunk. Created learners carry their intent row and audit row in this
 * transaction (INV-TRUTH-036).
 */
export async function writeLearnerOnboardingChunk(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  ctx: LearnerOnboardingChunkContext,
): Promise<LearnerOnboardingOutcome[]> {
  const { items, tenantId, organizationId, userId } = ctx;
  const prior = await tx.learner_onboarding_intents.findMany({
    where: {
      tenant_id: tenantId,
      intent_id: { in: items.map((item) => item.intentId) },
    },
    select: { intent_id: true, payload_digest: true, student_id: true },
    // Bounded by the chunk size (at most the batch's 1,500 items).
    take: items.length,
  });
  const recorded = new Map(prior.map((p) => [p.intent_id, p]));
  const taken = await admissionNumbersInUse(tx, tenantId, items);

  const outcomes: LearnerOnboardingOutcome[] = [];
  for (const item of items) {
    const decision = decideLearnerOnboardingItem(
      item,
      recorded.get(item.intentId),
      taken.has(item.admissionNumber),
    );
    if (decision.kind === 'outcome') {
      outcomes.push(decision.outcome);
      continue;
    }
    if (!(await hasSeat(tx, tenantId))) {
      outcomes.push(refused(item, 'seat_quota_exhausted'));
      continue;
    }
    const student = await tx.students.create({
      data: {
        first_name: item.firstName,
        last_name: item.lastName,
        admission_number: item.admissionNumber,
        date_of_birth: item.dateOfBirth,
        gender: item.gender,
        enrollment_date: item.enrollmentDate,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      select: { id: true },
    });
    await tx.learner_onboarding_intents.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        intent_id: item.intentId,
        student_id: student.id,
        payload_digest: item.payloadDigest,
        created_by: userId,
      },
    });
    // Official-record write: the audit row commits or rolls back with the
    // learner. Field values stay out of the audit payload.
    await audit.logAwait(
      {
        tenantId,
        userId,
        action: 'CREATE',
        resourceType: 'Student',
        resourceId: student.id,
        schoolId: organizationId,
        changes: { source: 'learner_onboarding_batch' },
      },
      { tx },
    );
    outcomes.push({
      row: item.row,
      intent_id: item.intentId,
      outcome: 'created',
      student_id: student.id,
    });
  }
  return outcomes;
}

function refused(
  item: PreparedLearnerRow,
  reason: LearnerRefusalReason,
): LearnerOnboardingOutcome {
  return {
    row: item.row,
    intent_id: item.intentId,
    outcome: 'refused',
    reason,
  };
}

/** Admission numbers held by a live learner in the tenant, among the chunk's items. */
async function admissionNumbersInUse(
  tx: Prisma.TransactionClient,
  tenantId: string,
  items: PreparedLearnerRow[],
): Promise<Set<string>> {
  if (items.length === 0) return new Set();
  const rows = await tx.students.findMany({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      admission_number: { in: items.map((item) => item.admissionNumber) },
    },
    select: { admission_number: true },
    take: items.length,
  });
  return new Set(rows.map((r) => r.admission_number));
}

/** True when a seat is available; false when the tenant's student quota is full. */
async function hasSeat(
  tx: Prisma.TransactionClient,
  tenantId: string,
): Promise<boolean> {
  try {
    await assertTenantSeatAvailable(tx, tenantId, QuotaCounterKey.MAX_STUDENTS);
    return true;
  } catch (error) {
    if (error instanceof DomainException) return false;
    throw error;
  }
}
