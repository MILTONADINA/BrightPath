import { randomUUID } from 'crypto';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  sourceApprovedTransferIn,
  transferStage,
} from '../testing/learner-membership-transfer-fixture';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-TRANSFER-EXTERNAL-IN-001 / FR-018: admit a minimum external record into one
 * destination scope without overwriting local history or importing unmapped data.
 */
const packet = (fullName: string, extra: Record<string, unknown> = {}) => ({
  source_ref: 'external/source-school/feed',
  packet: {
    full_name: fullName,
    date_of_birth: '2014-05-02',
    external_learner_ref: 'ext/learner/9',
    ...extra,
  },
  intent_id: randomUUID(),
});

describe('BP-TRANSFER-EXTERNAL-IN-001 FR-018 minimum external admission', () => {
  it('BP-TRANSFER-EXTERNAL-IN-001 FR-018: a duplicate identity opens reconciliation, leaves every local student and membership row byte-identical and blocks the destination decision', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner(['Ama', 'Mensah']);
    const students = world.prisma.rows('students').map((s) => ({ ...s }));
    const memberships = world.prisma
      .rows('learner_memberships')
      .map((s) => ({ ...s }));
    const sagaId = await sourceApprovedTransferIn(world);
    const result = await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      packet('ama   MENSAH'),
    );
    expect(result).toMatchObject({
      state: 'reconciliation_open',
      completed: false,
      destination_access: 'none',
    });
    expect(world.prisma.rows('students')).toEqual(students);
    expect(world.prisma.rows('learner_memberships')).toEqual(memberships);
    expect(
      world.prisma.rows('transfer_in_records')[0].learner_id ?? null,
    ).toBeNull();
    await expect(
      world.sagas.decide(
        world.ids.tenant,
        world.ids.decider,
        sagaId,
        'destination_decision',
        transferStage(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.TRANSFER_STAGE_NOT_ALLOWED });
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
  });

  it('BP-TRANSFER-EXTERNAL-IN-001 FR-018: a look-alike learner at a sibling school is not matched, so no sibling data shapes the reconciliation', async () => {
    const world = buildLearnerMembershipWorld();
    world.prisma.seed('students', {
      tenant_id: world.ids.tenant,
      organization_id: world.ids.sibling,
      first_name: 'Efua',
      middle_name: null,
      last_name: 'Sarpong',
      date_of_birth: new Date('2014-05-02T00:00:00.000Z'),
      deleted_at: null,
    });
    const sagaId = await sourceApprovedTransferIn(world);
    const result = await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      packet('Efua Sarpong'),
    );
    expect(result).toMatchObject({
      state: 'staged',
      reconciliation_state: 'staged',
    });
  });

  it.each([
    ['medical_notes', 'asthma-marker'],
    ['guardian_phone', '+233000-marker'],
    ['debt_balance', 'debt-marker-5000'],
    ['conduct_notes', 'detention-marker'],
  ])(
    'BP-TRANSFER-EXTERNAL-IN-001 FR-018: an unmapped property %s is never stored anywhere',
    async (key, value) => {
      const world = buildLearnerMembershipWorld();
      const sagaId = await sourceApprovedTransferIn(world);
      await world.transferIn.admit(
        world.ids.tenant,
        world.ids.decider,
        sagaId,
        packet('Efua Sarpong', { [key]: value }),
      );
      expect(JSON.stringify(world.prisma.tables)).not.toContain(String(value));
      expect(
        Object.keys(
          world.prisma.rows('transfer_in_records')[0].staged_payload as object,
        ).sort(),
      ).toEqual(['date_of_birth', 'external_learner_ref', 'full_name']);
    },
  );

  it('BP-TRANSFER-EXTERNAL-IN-001 FR-018: a rejected or compensated admission leaves the pending/failed stage visible and creates no learner, membership or relationship', async () => {
    const world = buildLearnerMembershipWorld();
    const sagaId = await sourceApprovedTransferIn(world);
    await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      packet('Efua Sarpong'),
    );
    await world.sagas.compensate(world.ids.tenant, world.ids.decider, sagaId, {
      reason_class: 'consent_revoked',
      evidence_ref: 'comp/1',
      intent_id: randomUUID(),
    });
    const view = await world.sagas.get(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
    );
    expect(view).toMatchObject({
      state: 'compensated',
      completed: false,
      destination_access: 'none',
    });
    expect(world.prisma.rows('students')).toHaveLength(0);
    expect(world.prisma.rows('learner_memberships')).toHaveLength(0);
    expect(world.prisma.rows('student_guardians')).toHaveLength(0);
    expect(world.prisma.rows('transfer_in_records')).toHaveLength(1);
  });

  it('BP-TRANSFER-EXTERNAL-IN-001 FR-018: an admission needs the admit capability: the issuing-only holder is refused and nothing is staged', async () => {
    const world = buildLearnerMembershipWorld();
    const sagaId = await sourceApprovedTransferIn(world);
    world.grants.revoke(world.ids.decider, 'transfer.in.admit');
    await expect(
      world.transferIn.admit(
        world.ids.tenant,
        world.ids.decider,
        sagaId,
        packet('Efua Sarpong'),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    expect(world.prisma.rows('transfer_in_records')).toHaveLength(0);
  });
});
