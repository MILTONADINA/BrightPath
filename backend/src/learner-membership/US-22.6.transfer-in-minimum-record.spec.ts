import { randomUUID } from 'crypto';
import { sourceApprovedTransferIn } from './testing/learner-membership-transfer-fixture';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * US-22.6 independent test: admit a packet whose identity duplicates an
 * existing learner: no overwrite, a reconciliation case opens; a failed
 * destination import shows pending/failed stages and no false completion.
 */
describe('US-22.6 admit a minimum external record into one destination scope', () => {
  it('opens reconciliation for a duplicate without overwriting', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner(['Kwame', 'Darko']);
    const before = {
      ...world.prisma.rows('students').find((s) => s.id === learnerId),
    };
    const sagaId = await sourceApprovedTransferIn(world);
    const admitted = await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      {
        source_ref: 'external/source',
        packet: {
          full_name: 'Kwame Darko',
          date_of_birth: '2014-05-02',
          external_learner_ref: 'x/1',
        },
        intent_id: randomUUID(),
      },
    );
    expect(admitted.reconciliation_state).toBe('conflict');
    expect(
      world.prisma.rows('students').find((s) => s.id === learnerId),
    ).toEqual(before);
  });

  it('a failed destination import is visible as failed and never completed', async () => {
    const world = buildLearnerMembershipWorld();
    const sagaId = await sourceApprovedTransferIn(world);
    await world.transferIn.admit(world.ids.tenant, world.ids.decider, sagaId, {
      source_ref: 'external/source',
      packet: {
        full_name: 'Esi Quaye',
        date_of_birth: '2013-02-02',
        external_learner_ref: 'x/2',
      },
      intent_id: randomUUID(),
    });
    await world.sagas.decide(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      'destination_decision',
      {
        decision: 'approve',
        evidence_ref: 'd/1',
        intent_id: randomUUID(),
      },
    );
    await world.sagas.handover(world.ids.tenant, world.ids.decider, sagaId, {
      step: 'effective',
      evidence_ref: 'h/1',
      intent_id: randomUUID(),
    });
    const failed = await world.sagas.handover(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      {
        step: 'destination_failed',
        evidence_ref: 'import/failure/1',
        intent_id: randomUUID(),
      },
    );
    expect(failed).toMatchObject({
      state: 'destination_failed',
      completed: false,
    });
    const read = await world.sagas.get(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
    );
    expect(read.stages.map((s) => s.to_state)).toEqual([
      'source_approved',
      'staged',
      'destination_accepted',
      'handed_over',
      'destination_failed',
    ]);
    expect(world.prisma.rows('learner_memberships')).toHaveLength(0);
  });
});
