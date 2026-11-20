import { randomUUID } from 'crypto';
import { ErrorCode } from '../../common/errors/error-codes';
import { isProvenNoEffect } from '../../common/errors/proven-no-effect-conflict.exception';
import {
  approvedBatchDecisions,
  batchBody,
  crashOnMembershipInsert,
} from '../testing/learner-membership-batch-fixture';
import {
  reentryDto,
  withdrawnLearner,
} from '../testing/learner-membership-reentry-fixture';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-GLOBAL-AC-004 / FR-003: retries reproduce the same server-issued effect,
 * the intent is bound to its semantic digest and an unknown outcome is never
 * converted to success.
 */
describe('BP-GLOBAL-AC-004 FR-003 durable idempotency binding', () => {
  it.each([
    ['reason', { reason: 'A different reason entirely' }],
    ['notice_ref', { notice_ref: 'notice/other' }],
    ['appeal_ref', { appeal_ref: 'appeal/other' }],
    ['effective_from', { effective_from: '2027-02-01' }],
    ['apply_mode', { apply_mode: 'batch' as const }],
    ['kind', { kind: 'repeat' as const }],
    ['target_cohort_id', { target_cohort_id: randomUUID() }],
    ['policy_version_id', { policy_version_id: randomUUID() }],
  ])(
    'BP-GLOBAL-AC-004 FR-003: the same intent with a changed %s is refused as a reused intent and adds no effect',
    async (_field, patch) => {
      const world = buildLearnerMembershipWorld();
      const { learnerId } = world.addLearner();
      const dto = world.decisionDto(learnerId);
      const first = await world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        dto,
      );
      const error = await world.decisions
        .record(world.ids.tenant, world.ids.decider, {
          ...dto,
          ...patch,
        } as typeof dto)
        .then(
          () => null,
          (e: unknown) => e,
        );
      expect(error).toMatchObject({
        code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      });
      expect(isProvenNoEffect(error)).toBe(true);
      expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
      expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
        first.effect_id,
      ]);
    },
  );

  it('BP-GLOBAL-AC-004 FR-003: a replayed batch and a replayed re-entry reproduce the first server-issued effect ids', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 3);
    const body = batchBody(items);
    const first = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      body,
    );
    const again = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      body,
    );
    expect(again.items.map((i) => i.effect_id)).toEqual(
      first.items.map((i) => i.effect_id),
    );
    expect(first.items.every((i) => typeof i.effect_id === 'string')).toBe(
      true,
    );
    expect(world.audits('progression.batch.item.applied')).toHaveLength(3);

    const w = withdrawnLearner(world);
    const dto = reentryDto(world, w.learnerId, w.priorMembershipId);
    const r1 = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    const r2 = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    expect(r2).toEqual(r1);
    expect(world.prisma.rows('progression_reentries')).toHaveLength(1);
    expect(world.audits('membership.reentered')).toHaveLength(1);
  });

  it('BP-GLOBAL-AC-004 FR-003: an unknown failure stays unmarked (indeterminate), commits nothing, and the retry under the same intent yields one effect', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const dto = world.decisionDto(learnerId);
    const restore = crashOnMembershipInsert(world, 1);
    const crash = await world.decisions
      .record(world.ids.tenant, world.ids.decider, dto)
      .then(
        () => null,
        (e: unknown) => e,
      );
    restore();
    expect(crash).toBeInstanceOf(Error);
    expect(isProvenNoEffect(crash)).toBe(false);
    expect(world.prisma.rows('progression_decisions')).toHaveLength(0);
    const done = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    expect(done.status).toBe('effective');
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
  });

  it('BP-GLOBAL-AC-004 FR-003: an intent is bound to its leaf, so the same intent from a sibling leaf never replays the first leaf effect', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const dto = world.decisionDto(learnerId);
    const first = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    const other = randomUUID();
    world.grants.grant(other, 'progression.promote', world.ids.sibling);
    const error = await world.decisions
      .record(world.ids.tenant, other, dto)
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect(error).toMatchObject({
      code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
    });
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
    expect(world.prisma.rows('progression_decisions')[0].id).toBe(first.id);
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      first.effect_id,
    ]);
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
  });
});
