import {
  type EnrolmentTx,
  loadPublishedPolicy,
  prerequisiteNotAuthorized,
  prerequisiteNotConfigured,
} from './enrolment-create-helper';

/**
 * The ONE enrolment-prerequisite definition (feature-96 FR-001/FR-003,
 * BP-ENROLMENT-CREATE-001; PROFILE-R2 answer sheet question 15, platform default).
 * Single enrolment and batch enrolment read the status set and the published-policy
 * gate from this file only. A future membership-based promotion must import it too.
 */
export const ENROLMENT_PREREQUISITE_POLICY_VERSION = 1;

/**
 * Learner record statuses that permit a new membership in the period. Every other
 * status is excluded: a single create is refused, a batch item is `conflicted`.
 */
export const LEARNER_STATUSES_PERMITTING_MEMBERSHIP: readonly string[] = [
  'active',
  'admitted',
  'enrolled',
];

export function learnerStatusPermitsMembership(status: string): boolean {
  return LEARNER_STATUSES_PERMITTING_MEMBERSHIP.includes(status);
}

/**
 * Single-create gate: the learner (tenant, school and not deleted) must hold a
 * status that permits a membership. Refuses with the existing prerequisite refusal.
 */
export async function assertLearnerStatusPermitsMembership(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
  learnerId: string,
): Promise<void> {
  const learner = await tx.students.findFirst({
    where: {
      id: learnerId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { current_status: true },
  });
  if (!learner || !learnerStatusPermitsMembership(learner.current_status)) {
    throw prerequisiteNotAuthorized();
  }
}

/**
 * Batch gate, evaluated before any item effect: the school must have a published
 * prerequisite policy, the same loader and refusal the single path uses.
 */
export async function assertPublishedPrerequisitePolicy(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const policy = await loadPublishedPolicy(tx, tenantId, organizationId);
  if (!policy) throw prerequisiteNotConfigured();
}
