import { randomUUID } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TRANSFER_TRANSITIONS,
  nextTransferState,
} from './transfer-saga.helper';
import {
  acceptedTransferOut,
  compensationBody,
  exportBody,
  handoverStep,
  sourceClosedTransferOut,
  transferStage,
} from './testing/learner-membership-transfer-fixture';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-011 (BP-CAND-0209): the external transfer is an explicit saga of distinct
 * states (request, source decision, destination decision, effective handover,
 * source closure, destination enrolment); pending or failed states grant no
 * destination access and no false completion; compensation is appended and
 * never erases source history; a sibling leaf gains nothing from the tenant.
 */
describe('FR-011 external transfer saga', () => {
  it('has distinct request, source, destination, handover, closure and enrolment states', () => {
    expect(Object.keys(TRANSFER_TRANSITIONS.out)).toEqual([
      'requested',
      'source_approved',
      'destination_accepted',
      'packet_issued',
      'handed_over',
      'source_closed',
      'destination_failed',
    ]);
    expect(
      nextTransferState('out', 'requested', 'handover', 'effective'),
    ).toBeNull();
    expect(
      nextTransferState('out', 'packet_issued', 'handover', 'source_closed'),
    ).toBeNull();
    expect(
      nextTransferState(
        'out',
        'handed_over',
        'handover',
        'destination_enrolled',
      ),
    ).toBeNull();
    expect(
      nextTransferState('out', 'completed', 'compensation', 'cancelled'),
    ).toBeNull();
    expect(
      nextTransferState(
        'in',
        'source_closed',
        'handover',
        'destination_enrolled',
      ),
    ).toBeNull();
  });

  it('refuses a handover before the destination decision (no skipped stage)', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const saga = await world.sagas.open(world.ids.tenant, world.ids.decider, {
      direction: 'out',
      learner_id: learnerId,
      counterpart_ref: 'external/destination',
      intent_id: randomUUID(),
    });
    expect(saga).toMatchObject({
      state: 'requested',
      completed: false,
      destination_access: 'none',
    });
    await expect(
      world.sagas.handover(
        world.ids.tenant,
        world.ids.decider,
        saga.id,
        handoverStep('effective'),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.TRANSFER_STAGE_NOT_ALLOWED });
    expect(world.prisma.rows('transfer_stages')).toHaveLength(0);
  });

  it('keeps effective handover, source closure and destination enrolment as separate stages', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId, membershipId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    await world.handovers.issue(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      exportBody(['full_name']),
    );

    const handed = await world.sagas.handover(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      handoverStep('effective'),
    );
    expect(handed).toMatchObject({
      state: 'handed_over',
      completed: false,
      next_stages: ['source_closure', 'compensation'],
    });
    expect(world.activeMemberships(learnerId)).toHaveLength(1);

    const closed = await world.sagas.handover(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      handoverStep('source_closed'),
    );
    expect(closed).toMatchObject({ state: 'source_closed', completed: false });
    expect(
      world.memberships(learnerId).find((m) => m.id === membershipId),
    ).toMatchObject({
      status: 'closed',
      closed_reason: 'transferred_out',
    });

    const done = await world.sagas.handover(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      handoverStep('destination_enrolled'),
    );
    expect(done).toMatchObject({
      state: 'completed',
      completed: true,
      destination_access: 'none',
    });
  });

  it('a failed destination import shows a failed stage and compensation keeps source history', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId, membershipId } = world.addLearner();
    const sagaId = await sourceClosedTransferOut(world, learnerId);
    const failed = await world.sagas.handover(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      handoverStep('destination_failed'),
    );
    expect(failed).toMatchObject({
      state: 'destination_failed',
      completed: false,
      failed_stage: 'destination_enrolment',
    });
    expect(world.audits('transfer.stage.failed')).toHaveLength(1);

    const stagesBefore = world.prisma
      .rows('transfer_stages')
      .map((s) => ({ ...s }));
    const membershipsBefore = world
      .memberships(learnerId)
      .map((m) => ({ ...m }));
    const compensated = await world.sagas.compensate(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      compensationBody(),
    );
    expect(compensated).toMatchObject({
      state: 'compensated',
      completed: false,
    });
    expect(
      world.prisma.rows('transfer_stages').slice(0, stagesBefore.length),
    ).toEqual(stagesBefore);
    expect(world.prisma.rows('transfer_stages')).toHaveLength(
      stagesBefore.length + 1,
    );
    expect(world.memberships(learnerId)).toEqual(membershipsBefore);
    expect(
      world.memberships(learnerId).find((m) => m.id === membershipId),
    ).toBeDefined();
    expect(world.prisma.rows('handover_packets')).toHaveLength(1);
    expect(world.audits('transfer.stage.compensated')).toHaveLength(1);
    await expect(
      world.sagas.compensate(
        world.ids.tenant,
        world.ids.decider,
        sagaId,
        compensationBody('cancelled'),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.TRANSFER_STAGE_NOT_ALLOWED });
  });

  it('a failed destination enrolment may be retried to completion under a new stage intent', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId } = world.addLearner();
    const sagaId = await sourceClosedTransferOut(world, learnerId);
    await world.sagas.handover(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      handoverStep('destination_failed'),
    );
    const retried = await world.sagas.handover(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      handoverStep('destination_enrolled'),
    );
    expect(retried).toMatchObject({ state: 'completed', completed: true });
  });

  it('a refused source decision is terminal and grants nothing', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const saga = await world.sagas.open(world.ids.tenant, world.ids.decider, {
      direction: 'out',
      learner_id: learnerId,
      counterpart_ref: 'external/destination',
      intent_id: randomUUID(),
    });
    const refused = await world.sagas.decide(
      world.ids.tenant,
      world.ids.decider,
      saga.id,
      'source_decision',
      transferStage('refuse'),
    );
    expect(refused).toMatchObject({
      state: 'source_refused',
      failed_stage: 'source_decision',
      next_stages: [],
    });
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
  });

  it('a sibling leaf in the same tenant cannot see or advance the saga', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    const siblingAdmin = randomUUID();
    world.grants.grant(siblingAdmin, 'transfer.in.admit', world.ids.sibling);
    await expect(
      world.sagas.get(world.ids.tenant, siblingAdmin, sagaId),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
    });
    await expect(
      world.sagas.decide(
        world.ids.tenant,
        siblingAdmin,
        sagaId,
        'destination_decision',
        transferStage(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND });
    const page = await world.sagas.list(world.ids.tenant, siblingAdmin, {});
    expect(page.data).toEqual([]);
  });

  it('a revoked grant refuses the next stage', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    world.grants.revoke(world.ids.decider, 'transfer.out.issue');
    world.grants.revoke(world.ids.decider, 'transfer.in.admit');
    await expect(
      world.sagas.handover(
        world.ids.tenant,
        world.ids.decider,
        sagaId,
        handoverStep('effective'),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
  });

  it('a stage intent reused on another saga is refused', async () => {
    const world = buildLearnerMembershipWorld();
    const a = world.addLearner(['Abena', 'Owusu']);
    const b = world.addLearner(['Kofi', 'Boateng']);
    const sagaA = await acceptedTransferOut(world, a.learnerId);
    const sagaB = await acceptedTransferOut(world, b.learnerId);
    const body = compensationBody('cancelled');
    await world.sagas.compensate(
      world.ids.tenant,
      world.ids.decider,
      sagaA,
      body,
    );
    await expect(
      world.sagas.compensate(world.ids.tenant, world.ids.decider, sagaB, body),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });
});
