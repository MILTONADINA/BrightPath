import { randomUUID } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import {
  acceptedTransferOut,
  sourceApprovedTransferIn,
  transferStage,
} from './testing/learner-membership-transfer-fixture';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-018 (BP-TRANSFER-EXTERNAL-IN-001): a minimum external record is staged
 * apart from local learners; a possible duplicate opens reconciliation and is
 * never merged; staging grants no learner access or membership.
 */
const packetFor = (fullName: string) => ({
  source_ref: 'external/source-school/feed',
  packet: {
    full_name: fullName,
    date_of_birth: '2014-05-02',
    external_learner_ref: 'ext/learner/9',
  },
  intent_id: randomUUID(),
});

describe('FR-018 transfer-in admission', () => {
  it('stages a new learner packet without creating a learner or membership', async () => {
    const world = buildLearnerMembershipWorld();
    const sagaId = await sourceApprovedTransferIn(world);
    const studentsBefore = world.prisma.rows('students').length;
    const result = await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      packetFor('Efua Sarpong'),
    );
    expect(result).toMatchObject({
      state: 'staged',
      reconciliation_state: 'staged',
      completed: false,
    });
    expect(world.prisma.rows('students')).toHaveLength(studentsBefore);
    expect(world.prisma.rows('learner_memberships')).toHaveLength(0);
  });

  it('opens reconciliation for a possible duplicate and never overwrites the local learner', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner(['Ama', 'Mensah']);
    const local = {
      ...world.prisma.rows('students').find((s) => s.id === learnerId),
    };
    const sagaId = await sourceApprovedTransferIn(world);
    const result = await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      packetFor('  AMA   mensah '),
    );
    expect(result).toMatchObject({
      state: 'reconciliation_open',
      reconciliation_state: 'conflict',
    });
    expect(
      world.prisma.rows('students').find((s) => s.id === learnerId),
    ).toEqual(local);
    await expect(
      world.sagas.decide(
        world.ids.tenant,
        world.ids.decider,
        sagaId,
        'destination_decision',
        transferStage('approve'),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.TRANSFER_STAGE_NOT_ALLOWED });
  });

  it('does not expose the staged packet or candidate in the saga read', async () => {
    const world = buildLearnerMembershipWorld();
    world.addLearner(['Ama', 'Mensah']);
    const sagaId = await sourceApprovedTransferIn(world);
    await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      packetFor('Ama Mensah'),
    );
    const read = JSON.stringify(
      await world.sagas.get(world.ids.tenant, world.ids.decider, sagaId),
    );
    expect(read).not.toContain('Ama');
    expect(read).not.toContain('candidate');
  });

  it('a transfer-in never reaches completed without a destination enrolment', async () => {
    const world = buildLearnerMembershipWorld();
    const sagaId = await sourceApprovedTransferIn(world);
    await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      packetFor('Efua Sarpong'),
    );
    await world.sagas.decide(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      'destination_decision',
      transferStage('approve'),
    );
    const handed = await world.sagas.handover(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      {
        step: 'effective',
        evidence_ref: 'h/1',
        intent_id: randomUUID(),
      },
    );
    expect(handed).toMatchObject({ state: 'handed_over', completed: false });
    await expect(
      world.sagas.handover(world.ids.tenant, world.ids.decider, sagaId, {
        step: 'destination_enrolled',
        evidence_ref: 'e/1',
        intent_id: randomUUID(),
      }),
    ).rejects.toMatchObject({ code: ErrorCode.TRANSFER_STAGE_NOT_ALLOWED });
  });
  it('stores only the mapped packet fields, never an unmapped sensitive property', async () => {
    const world = buildLearnerMembershipWorld();
    const sagaId = await sourceApprovedTransferIn(world);
    const body = packetFor('Efua Sarpong');
    (body.packet as Record<string, unknown>).medical_notes = 'asthma';
    (body.packet as Record<string, unknown>).guardian_phone = '+233000000000';
    await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      body,
    );
    const [record] = world.prisma.rows('transfer_in_records');
    expect(Object.keys(record.staged_payload as object).sort()).toEqual([
      'date_of_birth',
      'external_learner_ref',
      'full_name',
    ]);
    expect(JSON.stringify(world.prisma.tables)).not.toContain('asthma');
  });

  it('reports the pending stages after staging and never claims destination access', async () => {
    const world = buildLearnerMembershipWorld();
    const sagaId = await sourceApprovedTransferIn(world);
    const result = await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      packetFor('Efua Sarpong'),
    );
    expect(result).toMatchObject({
      failed_stage: null,
      next_stages: ['destination_decision', 'compensation'],
      destination_access: 'none',
    });
  });

  it('a replayed admission returns the same staged record without a second one', async () => {
    const world = buildLearnerMembershipWorld();
    const sagaId = await sourceApprovedTransferIn(world);
    const body = packetFor('Efua Sarpong');
    const first = await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      body,
    );
    const again = await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      body,
    );
    expect(again.transfer_in_record_id).toBe(first.transfer_in_record_id);
    expect(world.prisma.rows('transfer_in_records')).toHaveLength(1);
  });

  it('a transfer-out saga cannot admit an external record', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    await expect(
      world.transferIn.admit(
        world.ids.tenant,
        world.ids.decider,
        sagaId,
        packetFor('Efua Sarpong'),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.TRANSFER_STAGE_NOT_ALLOWED });
    expect(world.prisma.rows('transfer_in_records')).toHaveLength(0);
  });
});
