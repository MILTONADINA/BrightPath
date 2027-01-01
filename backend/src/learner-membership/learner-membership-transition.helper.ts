import { Prisma } from '@prisma/client';
import type { LearnerMembershipScope } from './learner-membership-scope.service';
import {
  capacityExceeded,
  cohortUnavailable,
  deciderConflict,
  membershipResourceNotFound,
  noActiveMembership,
  policyMissing,
  policyNotCurrent,
  programmeUnavailable,
  transitionConflict,
} from './learner-membership-errors.helper';

/** Transaction-scoped Prisma surface used by every transition read and write. */
export type MembershipTx = Prisma.TransactionClient;
type Scope = Pick<LearnerMembershipScope, 'tenantId' | 'organizationId'>;

/**
 * Programme types whose progression semantics this feature implements. Tertiary
 * credit, competency and award rules are separately admitted variants (FR-012):
 * any other type answers "unavailable pending its own schema and acceptance".
 */
export const SUPPORTED_PROGRAMME_TYPES: ReadonlySet<string> = new Set([
  'school_level',
]);

/** Membership closure reasons; each is a distinct transition (FR-009). */
export type MembershipClosedReason =
  'promoted' | 'repeated' | 'graduated' | 'transferred_out';

export function localDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** The learner must be a live student of this leaf (uniform not-found otherwise). */
export async function assertLearnerAtLeaf(
  tx: MembershipTx,
  scope: Scope,
  learnerId: string,
): Promise<void> {
  const learner = await tx.students.findFirst({
    where: {
      id: learnerId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!learner) throw membershipResourceNotFound();
}

/**
 * The cited policy version must be the school's approved version in force on
 * the effective date, of a supported programme type. No numeric rule is read or
 * evaluated here: the policy binds the decision, it never makes it (FR-012).
 */
export async function loadPolicyInForce(
  tx: MembershipTx,
  scope: Scope,
  policyVersionId: string,
  effectiveFrom: Date,
): Promise<{ id: string; requiredEvidence: string[] }> {
  // Shared with the publisher: a policy cannot change between validation and effect.
  const policyLock = `progression-policy-school:${JSON.stringify([scope.tenantId, scope.organizationId])}`;
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${policyLock}, 0))`,
  );
  const policy = await tx.progression_policy_versions.findFirst({
    where: {
      id: policyVersionId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: {
      id: true,
      status: true,
      programme_type: true,
      effective_from: true,
      effective_to: true,
      required_evidence: true,
    },
  });
  if (!policy) throw policyMissing();
  if (!SUPPORTED_PROGRAMME_TYPES.has(policy.programme_type)) {
    throw programmeUnavailable();
  }
  const eligibleStatus =
    policy.status === 'approved' ||
    (policy.status === 'superseded' && policy.effective_to != null);
  if (
    !eligibleStatus ||
    policy.effective_from > effectiveFrom ||
    (policy.effective_to != null && policy.effective_to <= effectiveFrom)
  ) {
    throw policyNotCurrent();
  }
  return {
    id: policy.id,
    requiredEvidence: parseKeys(policy.required_evidence),
  };
}

function parseKeys(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((key): key is string => typeof key === 'string');
}

/** Required component keys that are absent or not in the `approved` state. */
export function evidenceGaps(
  required: readonly string[],
  components: readonly { key: string; state: string }[],
): string[] {
  const approved = new Set(
    components.filter((c) => c.state === 'approved').map((c) => c.key),
  );
  return required.filter((key) => !approved.has(key));
}

/**
 * Conflict check: the decider may not be a linked guardian of the learner.
 * Returns the stored check reference. Further conflict classes (payer, relative
 * by policy) need their policy source first (open question).
 */
export async function assertNoDeciderConflict(
  tx: MembershipTx,
  scope: LearnerMembershipScope,
  learnerId: string,
): Promise<string> {
  const link = await tx.student_guardians.findFirst({
    where: {
      tenant_id: scope.tenantId,
      student_id: learnerId,
      guardians: { tenant_id: scope.tenantId, user_id: scope.actorId },
    },
    select: { id: true },
  });
  if (link) throw deciderConflict();
  // P3-34: a held or ended link is moved out of student_guardians; the person
  // is still a party and must not decide about this learner.
  const held = await tx.$queryRaw<{ guardian_hold?: boolean }[]>`
    SELECT true AS guardian_hold FROM public.guardian_link_cases c
     WHERE c.tenant_id=${scope.tenantId}::uuid AND c.learner_id=${learnerId}::uuid
       AND c.state IN ('held','ended')
       AND (c.user_id=${scope.actorId}::uuid OR EXISTS (SELECT 1 FROM public.guardians g
         WHERE c.party_type='guardian' AND g.tenant_id=c.tenant_id AND g.id=c.party_id
           AND g.user_id=${scope.actorId}::uuid)) LIMIT 1`;
  if (held.some((row) => row.guardian_hold)) throw deciderConflict();
  return 'guardian-link:v1:passed';
}

/**
 * The decision's source must be a membership of this learner at this leaf
 * (uniform not-found otherwise) that is still active (conflict otherwise).
 */
export async function assertSourceMembershipActive(
  tx: MembershipTx,
  scope: Scope,
  learnerId: string,
  membershipId: string,
): Promise<void> {
  const source = await tx.learner_memberships.findFirst({
    where: {
      id: membershipId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      learner_id: learnerId,
    },
    select: { status: true },
  });
  if (!source) throw membershipResourceNotFound();
  if (source.status !== 'active') throw transitionConflict();
}

export async function loadActiveMembership(
  tx: MembershipTx,
  scope: Scope,
  learnerId: string,
) {
  const active = await tx.learner_memberships.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      learner_id: learnerId,
      status: 'active',
    },
    select: { id: true, cohort_id: true, period_id: true },
  });
  if (!active) throw noActiveMembership();
  return active;
}

/**
 * The target cohort must be a published cohort version of this leaf with spare
 * capacity counted from authoritative active memberships under a cohort lock
 * (never a mutable counter).
 */
export async function loadCohortWithCapacity(
  tx: MembershipTx,
  scope: Scope,
  cohortId: string,
): Promise<{ id: string; periodId: string }> {
  const cohort = await tx.academic_cohort_versions.findFirst({
    where: {
      id: cohortId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: {
      id: true,
      status: true,
      capacity: true,
      calendar_version_id: true,
    },
  });
  if (!cohort || cohort.status !== 'published') throw cohortUnavailable();
  const lockKey = `learner-membership-cohort:${scope.tenantId}:${cohort.id}`;
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
  );
  const occupied = await tx.learner_memberships.count({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      cohort_id: cohort.id,
      status: 'active',
    },
  });
  if (occupied >= cohort.capacity) throw capacityExceeded();
  return { id: cohort.id, periodId: cohort.calendar_version_id };
}

/** Compare-and-set close of the active membership: exactly one row or a conflict. */
export async function closeMembership(
  tx: MembershipTx,
  scope: Scope,
  membershipId: string,
  reason: MembershipClosedReason,
  effectiveTo: Date,
  decisionId: string,
  learnerId?: string,
): Promise<void> {
  const closed = await tx.learner_memberships.updateMany({
    where: {
      id: membershipId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      ...(learnerId ? { learner_id: learnerId } : {}),
      status: 'active',
    },
    data: {
      status: 'closed',
      closed_reason: reason,
      effective_to: effectiveTo,
      closed_by_decision_id: decisionId,
    },
  });
  if (closed.count !== 1) throw transitionConflict();
}

export async function openMembership(
  tx: MembershipTx,
  scope: LearnerMembershipScope,
  input: {
    learnerId: string;
    cohort: { id: string; periodId: string };
    effectiveFrom: Date;
    priorMembershipId: string;
    decisionId: string;
    origin: 'decision' | 'reentry';
  },
): Promise<string> {
  const row = await tx.learner_memberships.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      learner_id: input.learnerId,
      period_id: input.cohort.periodId,
      cohort_id: input.cohort.id,
      status: 'active',
      effective_from: input.effectiveFrom,
      prior_membership_id: input.priorMembershipId,
      decision_id: input.decisionId,
      origin: input.origin,
      created_by: scope.actorId,
    },
    select: { id: true },
  });
  return row.id;
}

/**
 * Applies one decision's membership effect against the exact source membership
 * the decider decided on (compare-and-set): promote and repeat close it and
 * open a new membership that references it; graduate only closes it. If the
 * source was already closed by a concurrent promote, repeat, graduation,
 * withdrawal or transfer, the close changes no row and the decision is refused
 * with a conflict, so one learner has exactly one effective outcome.
 * Nothing here reads scores, attendance, balances, invoice records or library custody.
 * Returns the effect id (the new membership, or the closed one on graduation).
 */
export async function applyDecisionEffect(
  tx: MembershipTx,
  scope: LearnerMembershipScope,
  decision: {
    id: string;
    kind: string;
    learnerId: string;
    sourceMembershipId: string;
    targetCohortId: string | null;
    effectiveFrom: Date;
  },
): Promise<{ sourceMembershipId: string; effectId: string }> {
  const source = decision.sourceMembershipId;
  if (decision.kind === 'graduate') {
    await closeMembership(
      tx,
      scope,
      source,
      'graduated',
      decision.effectiveFrom,
      decision.id,
      decision.learnerId,
    );
    return { sourceMembershipId: source, effectId: source };
  }
  if (!decision.targetCohortId) throw cohortUnavailable();
  const cohort = await loadCohortWithCapacity(
    tx,
    scope,
    decision.targetCohortId,
  );
  const reason = decision.kind === 'promote' ? 'promoted' : 'repeated';
  await closeMembership(
    tx,
    scope,
    source,
    reason,
    decision.effectiveFrom,
    decision.id,
    decision.learnerId,
  );
  const effectId = await openMembership(tx, scope, {
    learnerId: decision.learnerId,
    cohort,
    effectiveFrom: decision.effectiveFrom,
    priorMembershipId: source,
    decisionId: decision.id,
    origin: 'decision',
  });
  return { sourceMembershipId: source, effectId };
}
