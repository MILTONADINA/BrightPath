jest.mock('../../common/capabilities/tvet-competency.capabilities', () => ({
  assertTvetCompetencyCapability: jest.fn(),
}));
jest.mock('./tvet-competency-scope', () => ({
  ...jest.requireActual('./tvet-competency-scope'),
  resolveTvetCompetencySchool: jest.fn(
    async (_p: unknown, tenantId: string, organizationId: string) => ({
      tenantId,
      organizationId,
    }),
  ),
  assertTvetCompetencyStudent: jest.fn(async () => undefined),
  requireTvetCompetencyStaff: jest.fn(async () => 'staff-1'),
}));
jest.mock('./tvet-competency-awards.helper', () => ({
  ...jest.requireActual('./tvet-competency-awards.helper'),
  loadTvetAwardRule: jest.fn(async () => null),
  latestTvetAwardDecision: jest.fn(async () => null),
}));
jest.mock('./tvet-competency-projection.helper', () => ({
  loadTvetProgrammeProjection: jest.fn(),
}));

import { TvetCompetencyAwardsService } from './tvet-competency-awards.service';
import { TvetCompetencyProgressService } from './tvet-competency-progress.service';

describe('US-91.7 awards from exact programme rules, never automatically', () => {
  const create = jest.fn();
  const prisma = {
    programs: { findFirst: jest.fn(async () => ({ id: 'p1' })) },
    competency_component_outcomes: { findFirst: jest.fn(async () => null) },
    competency_award_decisions: {
      findFirst: jest.fn(async () => null),
      create,
    },
    $transaction: jest.fn(),
  };
  const actor = {
    userId: 'u',
    roles: ['admin'],
    scope: { tenantWide: true, organizationIds: [] },
  };

  it('BP-BLUEPRINT-0616-001 US-91.7: Scenario: completing an example competency list without an award rule issues nothing', async () => {
    const progress = new TvetCompetencyProgressService(prisma as never);
    await expect(
      progress.eligibility(
        't1',
        's1',
        { organization_id: 'o1', program_id: 'p1' },
        actor,
      ),
    ).resolves.toEqual({
      result: 'no_rule',
    });
    expect(create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('BP-BLUEPRINT-0616-001 US-91.7: Scenario: with no rule in force even a human decision is refused as no_rule', async () => {
    const awards = new TvetCompetencyAwardsService(prisma as never);
    await expect(
      awards.decide(
        't1',
        's1',
        {
          organization_id: 'o1',
          intent_id: '00000000-0000-4000-8000-000000000001',
          program_id: 'p1',
          rule_version_id: 'r1',
          decision: 'award',
          reason: 'complete',
        },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'COMPETENCY.AWARD_NO_RULE' });
    expect(create).not.toHaveBeenCalled();
  });
});
