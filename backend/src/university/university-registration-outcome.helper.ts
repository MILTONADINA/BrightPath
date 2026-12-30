import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { commitAllOrNone } from '../academic/tertiary-registration.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  MAX_COMMIT_COURSES,
  type CommitTertiaryRegistrationDto,
} from './dto/tertiary-registration-commit.dto';
import { registrationScopeError } from './university-registration-commit.helper';
import type {
  RegistrationFeeDecision,
  RegistrationFeePlan,
  RegistrationFeeRefusal,
} from './university-registration-fee-policy';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

/**
 * FR-007 / FR-008 / US-88.5 (BP-BLUEPRINT-0507-001) registration commit outcomes.
 * Every requested course gets a persisted per-course outcome (committed, or not
 * committed with a typed reason) so a partial schedule can never read as complete.
 * An all-or-none intent with any full course commits nothing at all. A replay of
 * the same intent returns the stored committed set, outcomes and fee identities.
 */
type Leaf = { tenant_id: string; organization_id: string };

export type CourseOutcomeReason = 'capacity_full' | 'committed_nothing';

export interface CourseOutcome {
  offering_id: string;
  outcome: 'committed' | 'not_committed';
  reason: CourseOutcomeReason | null;
}

export interface FeeObligationIdentity {
  obligation_id: string;
  offering_id: string;
  /** Exact Decimal string. */
  amount: string;
  currency: string;
  /** Conditional on the approved policy; never a paid status. */
  status: 'conditional';
}

export interface RegistrationCommitResult {
  status: 'committed' | 'partial' | 'replayed';
  /** The stored aggregate state; a replay reports what was originally committed. */
  aggregate_status: 'committed' | 'partial';
  aggregate_id: string;
  organization_id: string;
  base_version: number;
  all_or_none: boolean;
  /** True only when every requested course was committed. */
  complete: boolean;
  reservations: { offering_id: string; outcome: 'reserved' }[];
  course_outcomes: CourseOutcome[];
  fee: {
    decision: RegistrationFeeDecision;
    obligations: FeeObligationIdentity[];
  };
}

export type CourseOutcomePlan =
  | {
      status: 'refused';
      diagnostics: { offering_id: string; reason: CourseOutcomeReason }[];
    }
  | {
      status: 'committed' | 'partial';
      committed: string[];
      outcomes: CourseOutcome[];
    };

/**
 * Pure. all_or_none: any full course refuses with a capacity diagnostic for it and
 * not-committed for the others (via commitAllOrNone). Otherwise courses with a
 * seat commit and the rest are recorded not committed; when no course has a seat
 * there is nothing to commit and the intent refuses with the same diagnostics.
 */
export function planCourseOutcomes(
  intentId: string,
  courses: { offeringId: string; seatsRemaining: number }[],
  allOrNone: boolean,
): CourseOutcomePlan {
  const ordered = [...courses].sort((a, b) =>
    a.offeringId.localeCompare(b.offeringId),
  );
  if (allOrNone) {
    const verdict = commitAllOrNone(intentId, ordered, new Map());
    if (verdict.status === 'not_committed') {
      return {
        status: 'refused',
        diagnostics: verdict.diagnostics.map((d) => ({
          offering_id: d.offeringId,
          reason: d.reason,
        })),
      };
    }
  }
  const outcomes: CourseOutcome[] = ordered.map((c) =>
    c.seatsRemaining > 0
      ? { offering_id: c.offeringId, outcome: 'committed', reason: null }
      : {
          offering_id: c.offeringId,
          outcome: 'not_committed',
          reason: 'capacity_full',
        },
  );
  const committed = outcomes
    .filter((o) => o.outcome === 'committed')
    .map((o) => o.offering_id);
  if (committed.length === 0) {
    return {
      status: 'refused',
      diagnostics: outcomes.map((o) => ({
        offering_id: o.offering_id,
        reason: 'capacity_full' as const,
      })),
    };
  }
  return {
    status: committed.length === ordered.length ? 'committed' : 'partial',
    committed,
    outcomes,
  };
}

export function capacityConflict(
  diagnostics: { offering_id: string; reason: CourseOutcomeReason }[],
): DomainException {
  return new DomainException(
    ErrorCode.TERTIARY_REGISTRATION_CAPACITY_CONFLICT,
    'A requested course has no free seat; nothing was committed',
    { diagnostics },
  );
}

export function feePolicyRefusal(
  refusal: RegistrationFeeRefusal,
): DomainException {
  return new DomainException(
    ErrorCode.TERTIARY_REGISTRATION_FEE_POLICY_INVALID,
    'The fee policy binding cannot be applied; nothing was committed',
    { reason: refusal },
  );
}

/**
 * Lost-response reconcile: a prior aggregate for this intent is returned exactly
 * as stored. The intent must name the same learner, period, flag and course set;
 * the prior school must be inside the caller's scope. Nothing is written.
 */
export async function replayPriorIntent(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  dto: CommitTertiaryRegistrationDto,
  requested: readonly string[],
): Promise<RegistrationCommitResult | null> {
  const prior = await tx.tertiary_registration_aggregates.findFirst({
    where: { tenant_id: context.tenantId, intent_id: dto.intent_id },
  });
  if (!prior) return null;
  if (
    !scopeCoversOrganization(context.organizationScope, prior.organization_id)
  ) {
    throw registrationScopeError('school_scope_refused');
  }
  const leaf = {
    tenant_id: context.tenantId,
    organization_id: prior.organization_id,
  };
  const [reservations, outcomes, obligations] = await Promise.all([
    tx.tertiary_course_reservations.findMany({
      where: { ...leaf, aggregate_id: prior.id },
      select: { offering_id: true },
      // unique (aggregate_id, offering_id); a commit holds at most MAX_COMMIT_COURSES.
      take: MAX_COMMIT_COURSES,
    }),
    tx.tertiary_registration_course_outcomes.findMany({
      where: { ...leaf, aggregate_id: prior.id },
      orderBy: { offering_id: 'asc' },
      take: MAX_COMMIT_COURSES,
    }),
    tx.tertiary_registration_fee_obligations.findMany({
      where: { ...leaf, aggregate_id: prior.id },
      orderBy: { offering_id: 'asc' },
      take: MAX_COMMIT_COURSES,
    }),
  ]);
  const reservedIds = reservations.map((r) => r.offering_id).sort();
  // Aggregates committed before outcomes were persisted are all-or-none with every course reserved.
  const courseOutcomes: CourseOutcome[] =
    outcomes.length > 0
      ? outcomes.map((o) => ({
          offering_id: o.offering_id,
          outcome: o.outcome as CourseOutcome['outcome'],
          reason: (o.reason as CourseOutcomeReason | null) ?? null,
        }))
      : reservedIds.map((id) => ({
          offering_id: id,
          outcome: 'committed' as const,
          reason: null,
        }));
  const priorAllOrNone = prior.all_or_none ?? true;
  const same =
    prior.student_id === dto.student_id &&
    prior.academic_year_id === dto.academic_year_id &&
    prior.semester === dto.semester &&
    priorAllOrNone === dto.all_or_none &&
    JSON.stringify(courseOutcomes.map((o) => o.offering_id).sort()) ===
      JSON.stringify([...requested]);
  if (!same) {
    throw new ConflictException({
      code: 'INTENT_ID_REUSED',
      message: 'intent_id was already used for a different registration',
    });
  }
  const aggregateStatus = prior.status === 'partial' ? 'partial' : 'committed';
  return {
    status: 'replayed',
    aggregate_status: aggregateStatus,
    aggregate_id: prior.id,
    organization_id: prior.organization_id,
    base_version: prior.base_version,
    all_or_none: priorAllOrNone,
    complete: courseOutcomes.every((o) => o.outcome === 'committed'),
    reservations: reservedIds.map((id) => ({
      offering_id: id,
      outcome: 'reserved' as const,
    })),
    course_outcomes: courseOutcomes,
    fee: {
      decision: (prior.fee_decision ??
        'no_approved_fee_policy') as RegistrationFeeDecision,
      obligations: obligations.map((o) => ({
        obligation_id: o.id,
        offering_id: o.offering_id,
        amount: o.amount.toString(),
        currency: o.currency,
        status: 'conditional' as const,
      })),
    },
  };
}

/**
 * Writes, in the caller's transaction, the aggregate, one reservation per committed
 * course, one outcome row per requested course, the conditional fee obligations,
 * the checked enrolled projection and the audit row. No delivery effect is sent.
 */
export async function writeRegistrationCommit(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  dto: CommitTertiaryRegistrationDto,
  leaf: Leaf,
  plan: Extract<CourseOutcomePlan, { committed: string[] }>,
  fee: Extract<RegistrationFeePlan, { ok: true }>,
  heldBy: Map<string, number>,
): Promise<RegistrationCommitResult> {
  const aggregate = await tx.tertiary_registration_aggregates.create({
    data: {
      ...leaf,
      student_id: dto.student_id,
      academic_year_id: dto.academic_year_id,
      semester: dto.semester,
      intent_id: dto.intent_id,
      base_version: dto.base_version,
      status: plan.status,
      all_or_none: dto.all_or_none,
      fee_decision: fee.decision,
      created_by: context.userId,
    },
  });
  await tx.tertiary_course_reservations.createMany({
    data: plan.committed.map((offeringId) => ({
      ...leaf,
      aggregate_id: aggregate.id,
      offering_id: offeringId,
      student_id: dto.student_id,
      outcome: 'reserved',
    })),
  });
  await tx.tertiary_registration_course_outcomes.createMany({
    data: plan.outcomes.map((o) => ({
      ...leaf,
      aggregate_id: aggregate.id,
      offering_id: o.offering_id,
      outcome: o.outcome,
      reason: o.reason,
    })),
  });
  const obligations: FeeObligationIdentity[] = [];
  for (const planned of fee.obligations) {
    const row = await tx.tertiary_registration_fee_obligations.create({
      data: {
        ...leaf,
        aggregate_id: aggregate.id,
        offering_id: planned.offeringId,
        student_id: dto.student_id,
        fee_policy_key: fee.policyKey as string,
        fee_policy_version: fee.policyVersion as number,
        amount: planned.amount,
        currency: planned.currency,
        status: 'conditional',
      },
    });
    obligations.push({
      obligation_id: row.id,
      offering_id: planned.offeringId,
      amount: planned.amount,
      currency: planned.currency,
      status: 'conditional',
    });
  }
  for (const offeringId of plan.committed) {
    await tx.course_offerings.updateMany({
      where: { ...leaf, id: offeringId },
      data: { current_enrollment: (heldBy.get(offeringId) ?? 0) + 1 },
    });
  }
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: leaf.tenant_id,
      user_id: context.userId,
      action: 'tertiary.registration.committed',
      resource_type: 'tertiary_registration_aggregate',
      resource_id: aggregate.id,
      school_id: leaf.organization_id,
      changes: {
        aggregate_status: plan.status,
        all_or_none: dto.all_or_none,
        committed_courses: plan.committed.length,
        not_committed_courses: plan.outcomes.length - plan.committed.length,
        fee_decision: fee.decision,
        fee_obligations: obligations.length,
      },
      status: 'success',
    },
  });
  return {
    status: plan.status,
    aggregate_status: plan.status,
    aggregate_id: aggregate.id,
    organization_id: leaf.organization_id,
    base_version: dto.base_version,
    all_or_none: dto.all_or_none,
    complete: plan.status === 'committed',
    reservations: plan.committed.map((id) => ({
      offering_id: id,
      outcome: 'reserved' as const,
    })),
    course_outcomes: plan.outcomes,
    fee: { decision: fee.decision, obligations },
  };
}
