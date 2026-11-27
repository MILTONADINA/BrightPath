import { randomUUID } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import { isProvenNoEffect } from '../common/errors/proven-no-effect-conflict.exception';
import * as routeHelper from './learner-membership-route.helper';
import { LEARNER_MEMBERSHIP_EFFECT_CARDINALITY_KEY } from './learner-membership-operations';
import { ProgressionBatchesController } from './progression-batches.controller';
import { ProgressionDecisionsController } from './progression-decisions.controller';
import { TransfersController } from './transfers.controller';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-003 (BP-GLOBAL-AC-004): every effectful route declares ZERO_OR_ONE; a
 * replay of the same intent reproduces the first effect; the same intent with
 * a different digest is refused with the shared idempotency code.
 */
describe('FR-003 durable idempotency contract', () => {
  it('declares an effect cardinality on every route, ZERO_OR_ONE for every POST', () => {
    for (const controller of [
      ProgressionDecisionsController,
      ProgressionBatchesController,
      TransfersController,
    ]) {
      expect(
        Array.from(
          Object.getOwnPropertyNames(controller.prototype).filter(
            (n) => n !== 'constructor',
          ),
        ).length,
      ).toBeGreaterThan(0);
      for (const name of Object.getOwnPropertyNames(
        controller.prototype,
      ).filter((n) => n !== 'constructor')) {
        const handler = (
          controller.prototype as unknown as Record<string, () => unknown>
        )[name];
        const cardinality = Reflect.getMetadata(
          LEARNER_MEMBERSHIP_EFFECT_CARDINALITY_KEY,
          handler,
        );
        const method = Reflect.getMetadata('method', handler);
        expect(cardinality).toBe(
          method === 1 /* RequestMethod.POST */ ? 'ZERO_OR_ONE' : 'NONE',
        );
      }
    }
  });

  it('replays a decision intent to the same decision and one membership effect', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const dto = world.decisionDto(learnerId);
    const first = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    const second = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    expect(second).toEqual(first);
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
  });

  it('refuses the same intent with a different request and leaves no effect', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const dto = world.decisionDto(learnerId, { apply_mode: 'batch' });
    await world.decisions.record(world.ids.tenant, world.ids.decider, dto);
    await expect(
      world.decisions.record(world.ids.tenant, world.ids.decider, {
        ...dto,
        reason: 'A different reason entirely',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
  });

  it('replays a transfer stage intent without a second stage row', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const saga = await world.sagas.open(world.ids.tenant, world.ids.decider, {
      direction: 'out',
      learner_id: learnerId,
      counterpart_ref: 'school/destination',
      intent_id: randomUUID(),
    });
    const stage = {
      decision: 'approve' as const,
      evidence_ref: 'decision/1',
      intent_id: randomUUID(),
    };
    await world.sagas.decide(
      world.ids.tenant,
      world.ids.decider,
      saga.id,
      'source_decision',
      stage,
    );
    const again = await world.sagas.decide(
      world.ids.tenant,
      world.ids.decider,
      saga.id,
      'source_decision',
      stage,
    );
    expect(again.state).toBe('source_approved');
    expect(world.prisma.rows('transfer_stages')).toHaveLength(1);
  });
});

describe('FR-003 shared IdempotencyInterceptor binding and indeterminate state', () => {
  const httpContext = (headers: Record<string, string>) =>
    ({ switchToHttp: () => ({ getRequest: () => ({ headers }) }) }) as never;

  it('binds the Idempotency-Key guard to every effectful decision route', () => {
    for (const name of ['record', 'correct', 'reenter'] as const) {
      const guards = Reflect.getMetadata(
        '__guards__',
        ProgressionDecisionsController.prototype[name],
      ) as unknown[];
      expect(guards).toContain(
        routeHelper.LearnerMembershipIdempotencyKeyGuard,
      );
    }
    for (const name of ['list', 'history'] as const) {
      const guards = (Reflect.getMetadata(
        '__guards__',
        ProgressionDecisionsController.prototype[name],
      ) ?? []) as unknown[];
      expect(guards).not.toContain(
        routeHelper.LearnerMembershipIdempotencyKeyGuard,
      );
    }
  });

  it('refuses a mutation without a usable Idempotency-Key, proven to have no effect', () => {
    const guard = new routeHelper.LearnerMembershipIdempotencyKeyGuard();
    let thrown: unknown;
    try {
      guard.canActivate(httpContext({}));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toMatchObject({ code: ErrorCode.VALIDATION_FIELD_REQUIRED });
    expect(isProvenNoEffect(thrown)).toBe(true);
    expect(
      guard.canActivate(httpContext({ 'idempotency-key': randomUUID() })),
    ).toBe(true);
    expect(
      guard.canActivate(httpContext({ 'x-idempotency-key': randomUUID() })),
    ).toBe(true);
  });

  it('marks a refusal raised inside the rolled-back effect as proven-no-effect', async () => {
    const world = buildLearnerMembershipWorld({ capacity: 0 });
    const { learnerId } = world.addLearner();
    const refused = await world.decisions
      .record(world.ids.tenant, world.ids.decider, world.decisionDto(learnerId))
      .catch((error: unknown) => error);
    expect(refused).toMatchObject({
      code: ErrorCode.PROGRESSION_CAPACITY_EXCEEDED,
    });
    expect(isProvenNoEffect(refused)).toBe(true);
    expect(world.prisma.rows('progression_decisions')).toHaveLength(0);
  });

  it('leaves an unknown failure unmarked, so the interceptor keeps it indeterminate', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    world.prisma.beforeCreate = (table) => {
      if (table === 'audit_logs') throw new Error('connection lost');
    };
    const failure = await world.decisions
      .record(world.ids.tenant, world.ids.decider, world.decisionDto(learnerId))
      .catch((error: unknown) => error);
    expect(isProvenNoEffect(failure)).toBe(false);
  });

  it('marks a capability refusal before any write as proven-no-effect', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const refused = await world.decisions
      .record(world.ids.tenant, randomUUID(), world.decisionDto(learnerId))
      .catch((error: unknown) => error);
    expect(isProvenNoEffect(refused)).toBe(true);
  });
});
