import { ErrorCode } from '../common/errors/error-codes';
import {
  applyDecisionEffect,
  assertSourceMembershipActive,
  loadActiveMembership,
  loadPolicyInForce,
} from './learner-membership-transition.helper';

const scope = {
  tenantId: 't1',
  organizationId: 'org-1',
  actorId: 'actor-1',
  capability: 'progression.promote',
};

describe('membership transition gaps', () => {
  it('treats a non-array evidence list as empty', async () => {
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(0),
      progression_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'p1',
          status: 'approved',
          programme_type: 'school_level',
          effective_from: new Date('2026-01-01T00:00:00Z'),
          required_evidence: null,
        }),
      },
    };
    const policy = await loadPolicyInForce(
      tx as never,
      scope,
      'p1',
      new Date('2026-11-01T00:00:00Z'),
    );
    expect(policy.requiredEvidence).toEqual([]);
  });

  it('refuses a missing source membership and a learner with no active membership', async () => {
    const tx = {
      learner_memberships: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      assertSourceMembershipActive(tx as never, scope, 'learner-1', 'mem-1'),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND });
    await expect(
      loadActiveMembership(tx as never, scope, 'learner-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_MEMBERSHIP_NOT_ACTIVE,
    });
  });

  it('refuses a promote that names no target cohort', async () => {
    await expect(
      applyDecisionEffect(txNever() as never, scope, {
        id: 'dec-1',
        kind: 'promote',
        learnerId: 'learner-1',
        sourceMembershipId: 'mem-1',
        targetCohortId: null,
        effectiveFrom: new Date('2026-11-01T00:00:00Z'),
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_COHORT_UNAVAILABLE });
  });
});

function txNever() {
  return new Proxy(
    {},
    {
      get() {
        throw new Error('tx should not be used');
      },
    },
  );
}
