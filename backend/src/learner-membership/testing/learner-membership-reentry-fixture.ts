import { randomUUID } from 'crypto';
import type { LearnerMembershipReentryDto } from '../dto/learner-membership.dto';
import type { LearnerMembershipWorld } from './learner-membership-world';

/** A learner whose only membership was closed by withdrawal (owned by BPA-DOMAIN-PERSISTENCE). */
export function withdrawnLearner(world: LearnerMembershipWorld) {
  const { learnerId, membershipId } = world.addLearner(['Yaw', 'Asante']);
  const membership = world.prisma
    .rows('learner_memberships')
    .find((m) => m.id === membershipId);
  Object.assign(membership ?? {}, {
    status: 'closed',
    closed_reason: 'withdrawn',
    effective_to: new Date('2026-03-01T00:00:00.000Z'),
  });
  return { learnerId, priorMembershipId: membershipId };
}

export function reentryDto(
  world: LearnerMembershipWorld,
  learnerId: string,
  priorMembershipId: string,
  overrides: Partial<LearnerMembershipReentryDto> = {},
): LearnerMembershipReentryDto {
  return {
    learner_id: learnerId,
    prior_membership_id: priorMembershipId,
    policy_version_id: world.policy.id as string,
    target_cohort_id: world.targetCohort.id as string,
    effective_from: '2027-01-11',
    reason: 'Family returned to the area; place available',
    notice_ref: 'notice/reentry/1',
    intent_id: randomUUID(),
    ...overrides,
  };
}
