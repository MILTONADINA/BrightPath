import { randomUUID } from 'crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../../common/errors/error-codes';
import { LearnerMembershipDecisionDto } from '../dto/learner-membership.dto';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-CAND-0210 / FR-009: promotion, repeat, graduation, withdrawal, re-entry and
 * exclusion are separate human-authorized, versioned transitions; data never
 * decides or streams a learner.
 */
describe('BP-CAND-0210 FR-009 separate human-authorized transitions', () => {
  it.each([
    'withdraw',
    'withdrawn',
    'exclude',
    'expel',
    'reenter',
    'stream',
    'auto',
  ])(
    'BP-CAND-0210 FR-009: %s is not a decision kind of the progression endpoint',
    async (kind) => {
      const world = buildLearnerMembershipWorld();
      const { learnerId } = world.addLearner();
      const dto = world.decisionDto(learnerId, { kind } as never);
      const errors = await validate(
        plainToInstance(LearnerMembershipDecisionDto, dto),
        { whitelist: true, forbidNonWhitelisted: true },
      );
      expect(errors.some((e) => e.property === 'kind')).toBe(true);
    },
  );

  it('BP-CAND-0210 FR-009: each kind needs its own capability, so a promote grant never authorizes a repeat or a graduation', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const promoter = randomUUID();
    world.grants.grant(promoter, 'progression.promote', world.ids.school);
    for (const kind of ['repeat', 'graduate'] as const) {
      await expect(
        world.decisions.record(
          world.ids.tenant,
          promoter,
          world.decisionDto(learnerId, { kind }),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
      });
    }
    expect(world.prisma.rows('progression_decisions')).toHaveLength(0);
    await world.decisions.record(
      world.ids.tenant,
      promoter,
      world.decisionDto(learnerId),
    );
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
  });

  it('BP-CAND-0210 FR-009: recording an approval for a batch changes no membership until a separate apply, and the decision keeps its decider', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const approved = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, { apply_mode: 'batch' }),
    );
    expect(approved.status).toBe('approved');
    expect(approved.effect_id).toBeNull();
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      membershipId,
    ]);
    expect(world.prisma.rows('progression_decisions')[0]).toMatchObject({
      decided_by: world.ids.decider,
      status: 'approved',
    });
  });

  it('BP-CAND-0210 FR-009: the prior period is retained with its closing reason, closing date and closing decision', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const before = { ...world.memberships(learnerId)[0] };
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    const prior = world
      .memberships(learnerId)
      .find((m) => m.id === membershipId);
    expect(prior).toMatchObject({
      status: 'closed',
      closed_reason: 'promoted',
      closed_by_decision_id: decision.id,
      period_id: before.period_id,
      cohort_id: before.cohort_id,
      effective_from: before.effective_from,
    });
    expect((prior?.effective_to as Date).toISOString().slice(0, 10)).toBe(
      '2027-01-11',
    );
    expect(world.memberships(learnerId)).toHaveLength(2);
  });

  it('BP-CAND-0210 FR-009: a decision DTO missing notice_ref, appeal_ref, reason or policy_version_id is rejected by validation', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    for (const missing of [
      'notice_ref',
      'appeal_ref',
      'reason',
      'policy_version_id',
    ] as const) {
      const dto = world.decisionDto(learnerId, {
        [missing]: undefined,
      } as never);
      const errors = await validate(
        plainToInstance(LearnerMembershipDecisionDto, dto),
        { whitelist: true, forbidNonWhitelisted: true },
      );
      expect({
        missing,
        rejected: errors.some((e) => e.property === missing),
      }).toEqual({ missing, rejected: true });
    }
  });

  it('BP-CAND-0210 FR-009: changing a score, attendance or balance column on the learner row promotes nothing and a decision does not copy them', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const student = world.prisma
      .rows('students')
      .find((s) => s.id === learnerId) as Record<string, unknown>;
    Object.assign(student, {
      average_score: 98,
      attendance_percentage: 99,
      fee_balance: 0,
    });
    world.prisma.queries.length = 0;
    await world.reads.listDecisions(world.ids.tenant, world.ids.decider, {});
    await world.reads.history(
      world.ids.tenant,
      world.ids.decider,
      learnerId,
      {},
    );
    const readQueries = JSON.stringify(world.prisma.queries);
    expect(world.prisma.queries.length).toBeGreaterThan(0);
    expect(readQueries).not.toMatch(
      /average_score|attendance_percentage|fee_balance/,
    );
    // Reads with planted data decide nothing: only an explicit decision call does.
    expect(world.prisma.rows('progression_decisions')).toHaveLength(0);
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      membershipId,
    ]);
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    const queried = JSON.stringify(world.prisma.queries);
    expect(world.prisma.queries.length).toBeGreaterThan(0);
    expect(queried).not.toMatch(
      /average_score|attendance_percentage|fee_balance|\bscore\b|attendance|balance/,
    );
    expect(
      JSON.stringify(world.prisma.rows('progression_decisions')),
    ).not.toMatch(/average_score|attendance_percentage|fee_balance/);
    expect(Object.keys(decision)).not.toEqual(
      expect.arrayContaining(['average_score']),
    );
  });
});
