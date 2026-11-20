import { randomUUID } from 'crypto';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  acceptedTransferOut,
  compensationBody,
  exportBody,
  handoverStep,
  sourceClosedTransferOut,
  transferStage,
} from '../testing/learner-membership-transfer-fixture';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-CAND-0209 / FR-011: an external transfer is an explicit saga; pending or
 * failed states grant no destination access; compensation never erases source
 * history; a sibling school gains nothing from sharing the tenant.
 */
describe('BP-CAND-0209 FR-011 external transfer saga', () => {
  it('BP-CAND-0209 FR-011: every state before the destination enrolment reports no destination access and not completed', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId } = world.addLearner();
    const seen: {
      state: string;
      completed: boolean;
      destination_access: string;
    }[] = [];
    const note = (view: {
      state: string;
      completed: boolean;
      destination_access?: string;
    }) => {
      expect(view.destination_access).toBe('none');
      seen.push({
        state: view.state,
        completed: view.completed,
        destination_access: view.destination_access as string,
      });
    };
    const open = await world.sagas.open(world.ids.tenant, world.ids.decider, {
      direction: 'out',
      learner_id: learnerId,
      counterpart_ref: 'external/destination',
      intent_id: randomUUID(),
    });
    note(open as never);
    note(
      (await world.sagas.decide(
        world.ids.tenant,
        world.ids.decider,
        open.id,
        'source_decision',
        transferStage(),
      )) as never,
    );
    note(
      (await world.sagas.decide(
        world.ids.tenant,
        world.ids.decider,
        open.id,
        'destination_decision',
        transferStage(),
      )) as never,
    );
    await world.handovers.issue(
      world.ids.tenant,
      world.ids.decider,
      open.id,
      exportBody(['full_name']),
    );
    note(
      (await world.sagas.get(
        world.ids.tenant,
        world.ids.decider,
        open.id,
      )) as never,
    );
    note(
      (await world.sagas.handover(
        world.ids.tenant,
        world.ids.decider,
        open.id,
        handoverStep('effective'),
      )) as never,
    );
    note(
      (await world.sagas.handover(
        world.ids.tenant,
        world.ids.decider,
        open.id,
        handoverStep('source_closed'),
      )) as never,
    );
    note(
      (await world.sagas.handover(
        world.ids.tenant,
        world.ids.decider,
        open.id,
        handoverStep('destination_failed'),
      )) as never,
    );
    expect(seen.map((s) => s.state)).toEqual([
      'requested',
      'source_approved',
      'destination_accepted',
      'packet_issued',
      'handed_over',
      'source_closed',
      'destination_failed',
    ]);
    expect(
      seen.every(
        (s) => s.completed === false && s.destination_access === 'none',
      ),
    ).toBe(true);
    expect(
      world.prisma
        .rows('learner_memberships')
        .filter((m) => m.organization_id !== world.ids.school),
    ).toHaveLength(0);
  });

  it('BP-CAND-0209 FR-011: the refused destination decision and a stage skip both leave the learner membership untouched', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const saga = await world.sagas.open(world.ids.tenant, world.ids.decider, {
      direction: 'out',
      learner_id: learnerId,
      counterpart_ref: 'external/destination',
      intent_id: randomUUID(),
    });
    await expect(
      world.sagas.handover(
        world.ids.tenant,
        world.ids.decider,
        saga.id,
        handoverStep('source_closed'),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.TRANSFER_STAGE_NOT_ALLOWED });
    await world.sagas.decide(
      world.ids.tenant,
      world.ids.decider,
      saga.id,
      'source_decision',
      transferStage(),
    );
    const refused = await world.sagas.decide(
      world.ids.tenant,
      world.ids.decider,
      saga.id,
      'destination_decision',
      transferStage('refuse'),
    );
    expect(refused.completed).toBe(false);
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      membershipId,
    ]);
    await expect(
      world.sagas.handover(
        world.ids.tenant,
        world.ids.decider,
        saga.id,
        handoverStep('effective'),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.TRANSFER_STAGE_NOT_ALLOWED });
  });

  it('BP-CAND-0209 FR-011: compensation appends a stage and keeps every source row, stage, packet and audit already written', async () => {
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
    const snapshot = {
      memberships: world.prisma
        .rows('learner_memberships')
        .map((r) => ({ ...r })),
      packets: world.prisma.rows('handover_packets').map((r) => ({ ...r })),
      stages: world.prisma.rows('transfer_stages').map((r) => ({ ...r })),
      audits: world.prisma.rows('audit_logs').map((r) => ({ ...r })),
    };
    await world.sagas.compensate(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      compensationBody('consent_revoked'),
    );
    expect(world.prisma.rows('learner_memberships')).toEqual(
      snapshot.memberships,
    );
    expect(world.prisma.rows('handover_packets')).toEqual(snapshot.packets);
    expect(
      world.prisma.rows('transfer_stages').slice(0, snapshot.stages.length),
    ).toEqual(snapshot.stages);
    expect(
      world.prisma.rows('audit_logs').slice(0, snapshot.audits.length),
    ).toEqual(snapshot.audits);
    expect(world.prisma.rows('transfer_stages')).toHaveLength(
      snapshot.stages.length + 1,
    );
  });

  it('BP-CAND-0209 FR-011: a sibling school in the same tenant cannot list, read, advance or compensate the saga even with the same capabilities', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    const sibling = randomUUID();
    for (const capability of [
      'transfer.out.issue',
      'transfer.in.admit',
    ] as const)
      world.grants.grant(sibling, capability, world.ids.sibling);
    expect(
      (await world.sagas.list(world.ids.tenant, sibling, {})).data,
    ).toHaveLength(0);
    for (const attempt of [
      () => world.sagas.get(world.ids.tenant, sibling, sagaId),
      () =>
        world.sagas.handover(
          world.ids.tenant,
          sibling,
          sagaId,
          handoverStep('effective'),
        ),
      () =>
        world.sagas.compensate(
          world.ids.tenant,
          sibling,
          sagaId,
          compensationBody('cancelled'),
        ),
      () =>
        world.handovers.issue(
          world.ids.tenant,
          sibling,
          sagaId,
          exportBody(['full_name']),
        ),
    ]) {
      await expect(attempt()).rejects.toMatchObject({
        code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
      });
    }
    expect(world.prisma.rows('handover_packets')).toHaveLength(0);
    expect(
      world.prisma
        .rows('transfer_stages')
        .every((s) => s.organization_id === world.ids.school),
    ).toBe(true);
  });
});
