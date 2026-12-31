import { lockLearnerYears } from '../../enrolment-read/learner-year-lock.helper';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { learnerStatusPermitsMembership } from '../../enrolment-create/enrolment-prerequisite-policy.helper';
import {
  LEARNER_BATCH_ITEM_CODES,
  LEARNER_BATCH_OUTCOMES,
  LEARNER_BATCH_STATES,
} from './learner-batch.constants';
import { recordLearnerBatchItemOutcome } from './learner-batch-item-record.helper';
import { currentEnrolmentOfLearner } from '../../enrolment-read/current-enrolments.helper';
import { rosterCounts } from '../../enrolment-read/membership-roster.helper';
import { decideLearnerOnlyItem } from './learner-only-item-helper';

/**
 * Version label of the rule evaluated at each item's commit (FR-003). The
 * platform has no versioned enrolment-policy entity yet, so the recorded
 * version names the capacity recount rule plus the section's own snapshot.
 */
export const LEARNER_BATCH_POLICY_VERSION = 'enrolment-capacity-recount:v1';

export class LearnerBatchLeaseLostError extends Error {}

export interface LearnerBatchItemContext {
  tenantId: string;
  organizationId: string;
  academicYearId: string;
  batchId: string;
  leaseOwner: string;
  actorId: string;
  enrollmentDate: Date;
  learnerOnly?: boolean;
  policyVersion?: string;
}

type ItemRow = Prisma.learner_batch_itemsGetPayload<object>;

interface LockedSection {
  id: string;
  capacity: number | null;
  grade_level_id: string | null;
  academic_year_id: string | null;
  is_active: boolean;
}

/**
 * Apply ONE batch item inside the caller's Serializable transaction (FR-003:
 * recount-then-insert at the item's own commit). The item outcome, its effect
 * and the batch counters commit together, so a crash either leaves the item
 * `pending` (re-run on resume) or terminal with its effect id — an item is
 * never applied twice (FR-004, SC-002).
 */
export async function commitLearnerBatchItem(
  tx: Prisma.TransactionClient,
  ctx: LearnerBatchItemContext,
  itemIndex: number,
): Promise<string | null> {
  const batch = await tx.learner_batches.findFirst({
    where: {
      id: ctx.batchId,
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      state: LEARNER_BATCH_STATES.PROCESSING,
      lease_owner: ctx.leaseOwner,
    },
    select: { id: true },
  });
  if (!batch) throw new LearnerBatchLeaseLostError('Batch lease lost');
  const item = await tx.learner_batch_items.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      batch_id: ctx.batchId,
      item_index: itemIndex,
      outcome: LEARNER_BATCH_OUTCOMES.PENDING,
    },
  });
  if (!item) return null; // already terminal: never re-applied
  const decided = !(await isStandaloneLearnerBatch(tx, ctx))
    ? refuse(
        LEARNER_BATCH_OUTCOMES.REJECTED,
        LEARNER_BATCH_ITEM_CODES.TARGET_INVALID,
      )
    : ctx.learnerOnly
      ? await decideLearnerOnlyItem(tx, ctx, item)
      : await decideItem(tx, ctx, item);
  await recordLearnerBatchItemOutcome(tx, ctx, item, decided);
  return decided.outcome;
}

/**
 * SEC-114: until learner-number uniqueness is school-scoped, group imports
 * cannot safely expose write outcomes. Enforce the approved standalone-only
 * topology (LB-06-F07) before any number-dependent read or write, in the item's
 * Serializable transaction. Do not infer topology from learner collisions.
 */
async function isStandaloneLearnerBatch(
  tx: Prisma.TransactionClient,
  ctx: LearnerBatchItemContext,
): Promise<boolean> {
  const organizations = await tx.organizations.findMany({
    where: { tenant_id: ctx.tenantId },
    select: { id: true, type: true, parent_organization_id: true },
    take: 2,
  });
  return (
    organizations.length === 1 &&
    organizations[0].id === ctx.organizationId &&
    organizations[0].type === 'school' &&
    organizations[0].parent_organization_id === null
  );
}

export interface LearnerBatchItemDecision {
  outcome: string;
  error_code: string | null;
  capacity_snapshot: Prisma.InputJsonValue | null;
  effect_id: string | null;
  student_id: string | null;
  enrollment_id: string | null;
}

function refuse(
  outcome: string,
  code: string,
  snapshot: Prisma.InputJsonValue | null = null,
): LearnerBatchItemDecision {
  return {
    outcome,
    error_code: code,
    capacity_snapshot: snapshot,
    effect_id: null,
    student_id: null,
    enrollment_id: null,
  };
}

async function decideItem(
  tx: Prisma.TransactionClient,
  ctx: LearnerBatchItemContext,
  item: ItemRow,
): Promise<LearnerBatchItemDecision> {
  const { REJECTED, CONFLICTED } = LEARNER_BATCH_OUTCOMES;
  const learner = await tx.students.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      admission_number: item.learner_number,
    },
    select: {
      id: true,
      organization_id: true,
      current_status: true,
      deleted_at: true,
    },
  });
  // FR-023: the learner-year lock comes before the section row lock.
  if (learner) {
    await lockLearnerYears(tx, ctx.tenantId, [
      { learnerId: learner.id, academicYearId: ctx.academicYearId },
    ]);
  }
  const section = await lockTargetSection(tx, ctx, item);
  if (!section || !item.grade_level_id)
    return refuse(REJECTED, LEARNER_BATCH_ITEM_CODES.TARGET_INVALID);

  if (
    learner &&
    (learner.organization_id !== ctx.organizationId ||
      learner.deleted_at !== null ||
      !learnerStatusPermitsMembership(learner.current_status))
  ) {
    return refuse(CONFLICTED, LEARNER_BATCH_ITEM_CODES.LEARNER_CONFLICT);
  }
  // FR-006: a new learner record needs only identity minimum (learner number
  // and a name). Date of birth and sex are optional under LB-08, so they are
  // stored as NULL when the row did not carry them — never fabricated.
  if (!learner && !hasMinimumIdentity(item)) {
    return refuse(REJECTED, LEARNER_BATCH_ITEM_CODES.FIELDS_REQUIRED);
  }
  const school = {
    tenantId: ctx.tenantId,
    organizationId: ctx.organizationId,
  };
  if (learner) {
    const year = await currentEnrolmentOfLearner(
      tx,
      school,
      learner.id,
      ctx.academicYearId,
    );
    // FR-020: a year the membership store holds takes no stored row.
    if (year.current) {
      return refuse(CONFLICTED, LEARNER_BATCH_ITEM_CODES.ENROLMENT_EXISTS);
    }
    if (year.heldByMembership) {
      return refuse(CONFLICTED, LEARNER_BATCH_ITEM_CODES.ENROLMENT_WITHDRAWN);
    }
  }

  const activeInSection =
    section.capacity == null
      ? null
      : ((await rosterCounts(tx, school, [section.id])).get(section.id) ?? 0);
  const snapshot = { capacity: section.capacity, active: activeInSection };
  if (section.capacity != null && (activeInSection ?? 0) >= section.capacity) {
    return refuse(
      REJECTED,
      LEARNER_BATCH_ITEM_CODES.CAPACITY_CHANGED,
      snapshot,
    );
  }

  const studentId =
    learner?.id ??
    (
      await tx.students.create({
        data: {
          tenant_id: ctx.tenantId,
          organization_id: ctx.organizationId,
          admission_number: item.learner_number,
          first_name: item.first_name,
          last_name: item.last_name,
          date_of_birth: item.date_of_birth ?? null,
          gender: item.gender ?? null,
          current_status: 'active',
          enrollment_date: ctx.enrollmentDate,
        },
        select: { id: true },
      })
    ).id;
  const enrollment = await tx.student_enrollments.create({
    data: {
      tenant_id: ctx.tenantId,
      student_id: studentId,
      academic_year_id: ctx.academicYearId,
      grade_level_id: item.grade_level_id,
      class_section_id: section.id,
      status: 'enrolled',
      enrollment_date: ctx.enrollmentDate,
    },
    select: { id: true },
  });
  return {
    outcome: LEARNER_BATCH_OUTCOMES.COMMITTED,
    error_code: null,
    capacity_snapshot: snapshot,
    effect_id: randomUUID(),
    student_id: studentId,
    enrollment_id: enrollment.id,
  };
}

/**
 * FR-006 minimum identity for a student record that must be created: the
 * school learner number and a name. Date of birth and sex are not part of it.
 */
function hasMinimumIdentity(item: ItemRow): boolean {
  return [item.learner_number, item.first_name, item.last_name].every(
    (value) => typeof value === 'string' && value.trim() !== '',
  );
}

/**
 * Lock the target section row (tenant- and school-predicated through its class,
 * INV-TENANCY-013) for the rest of the item's
 * transaction, then re-verify cohort coherence and school ownership.
 */
async function lockTargetSection(
  tx: Prisma.TransactionClient,
  ctx: LearnerBatchItemContext,
  item: ItemRow,
): Promise<LockedSection | null> {
  if (!item.class_section_id || !item.grade_level_id) return null;
  const rows = await tx.$queryRaw<LockedSection[]>(Prisma.sql`
    SELECT cs.id, cs.capacity, cs.grade_level_id, cs.academic_year_id, cs.is_active
      FROM public.class_sections cs
      JOIN public.classes c
        ON c.id = cs.class_id
       AND c.tenant_id = ${ctx.tenantId}::uuid
       AND c.organization_id = ${ctx.organizationId}::uuid
     WHERE cs.id = ${item.class_section_id}::uuid
       AND cs.tenant_id = ${ctx.tenantId}::uuid
       AND cs.source_cohort_key IS NULL
     FOR UPDATE OF cs`);
  const section = rows[0];
  if (!section || !section.is_active) return null;
  if (section.grade_level_id !== item.grade_level_id) return null;
  if (
    section.academic_year_id !== null &&
    section.academic_year_id !== ctx.academicYearId
  ) {
    return null;
  }
  const grade = await tx.grade_levels.findFirst({
    where: {
      id: item.grade_level_id,
      tenant_id: ctx.tenantId,
      OR: [{ organization_id: ctx.organizationId }, { organization_id: null }],
    },
    select: { id: true },
  });
  return grade ? section : null;
}
