import { ErrorCode } from '../common/errors/error-codes';
import {
  APPROVED_HANDOVER_FIELDS,
  HANDOVER_FIELD_RESOLVERS,
} from './transfer-handover-fields';
import {
  acceptedTransferOut,
  exportBody,
  sourceApprovedTransferIn,
} from './testing/learner-membership-transfer-fixture';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-019 (BP-TRANSFER-EXTERNAL-OUT-001): one minimum authorized handover to a
 * confirmed destination with basis, expiry and an irreversible-download
 * warning; unapproved financial, clinical or conduct evidence is impossible to
 * include; unrelated debt never blocks the lawful transfer.
 */
describe('FR-019 minimum handover export', () => {
  it('ships with no approved packet field until the owner approves one', () => {
    expect(APPROVED_HANDOVER_FIELDS.size).toBe(0);
  });

  it('an unrecorded date of birth is absent from the packet, never a fabricated date (FR-006)', async () => {
    const scope = { tenantId: 'tenant-1', organizationId: 'school-1' };
    const value = (date_of_birth: Date | null) =>
      HANDOVER_FIELD_RESOLVERS.date_of_birth(
        {
          students: {
            findFirst: jest.fn().mockResolvedValue({ date_of_birth }),
          },
        } as never,
        scope,
        'learner-1',
      );

    await expect(value(null)).resolves.toBeNull();
    await expect(value(new Date('2014-05-02T00:00:00.000Z'))).resolves.toBe(
      '2014-05-02',
    );
    await expect(
      HANDOVER_FIELD_RESOLVERS.date_of_birth(
        { students: { findFirst: jest.fn().mockResolvedValue(null) } } as never,
        scope,
        'learner-1',
      ),
    ).resolves.toBeNull();
  });

  it('has no resolver for financial, clinical, conduct, guardian, payer or library data', () => {
    expect(
      Object.keys(HANDOVER_FIELD_RESOLVERS).filter((k) =>
        /fee|balance|debt|invoice|medical|clinic|health|conduct|discipline|guardian|payer|library/.test(
          k,
        ),
      ),
    ).toEqual([]);
  });

  it('exports only the approved fields to the confirmed recipient', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name', 'date_of_birth'],
    });
    const { learnerId } = world.addLearner(['Ama', 'Mensah']);
    const sagaId = await acceptedTransferOut(world, learnerId);
    const issued = await world.handovers.issue(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      exportBody(['full_name']),
    );
    expect(issued.packet.values).toEqual({ full_name: 'Ama Mensah' });
    expect(issued.state).toBe('packet_issued');
    expect(issued.irreversible_download_warning).toBeTruthy();
    expect(world.prisma.rows('handover_packets')[0]).toMatchObject({
      recipient_confirmation_ref: 'confirmation/recipient/1',
      basis_ref: 'basis/consent/1',
      irreversible_download_acknowledged: true,
    });
  });

  it('refuses a field outside the approved packet with no effect', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    await expect(
      world.handovers.issue(
        world.ids.tenant,
        world.ids.decider,
        sagaId,
        exportBody(['full_name', 'conduct_records']),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.TRANSFER_PACKET_FIELD_NOT_APPROVED,
    });
    expect(world.prisma.rows('handover_packets')).toHaveLength(0);
  });

  it('refuses an expired packet', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    await expect(
      world.handovers.issue(world.ids.tenant, world.ids.decider, sagaId, {
        ...exportBody(['full_name']),
        expires_at: '2020-01-01T00:00:00.000Z',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.TRANSFER_RECIPIENT_UNCONFIRMED });
  });

  it('is not blocked by debt or library custody: no finance or library model is read', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name', 'last_level_code'],
    });
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    const issued = await world.handovers.issue(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      exportBody(['full_name', 'last_level_code']),
    );
    expect(issued.packet.values).toMatchObject({ last_level_code: 'L1' });
    expect(
      [...world.prisma.touched].filter((m) =>
        /invoice|fee|payment|library|conduct|behavior|medical/.test(m),
      ),
    ).toEqual([]);
  });
  it('reaches the destination only through the sandbox adapter, which dispatches nothing', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    const issued = await world.handovers.issue(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      exportBody(['full_name']),
    );
    expect(issued.delivery).toEqual({
      status: 'not_dispatched',
      reference: null,
    });
    expect(issued.completed).toBe(false);
  });

  it('a replayed export returns field keys only and issues no second packet', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    const body = exportBody(['full_name']);
    await world.handovers.issue(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      body,
    );
    const again = await world.handovers.issue(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      body,
    );
    expect(again.packet).toMatchObject({ fields: ['full_name'], values: null });
    expect(again.delivery).toBeNull();
    expect(world.prisma.rows('handover_packets')).toHaveLength(1);
  });

  it('refuses an inherited property name as a packet field', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name', 'constructor'],
    });
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    await expect(
      world.handovers.issue(
        world.ids.tenant,
        world.ids.decider,
        sagaId,
        exportBody(['constructor']),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.TRANSFER_PACKET_FIELD_NOT_APPROVED,
    });
  });

  it('refuses an export without the irreversible-download acknowledgement', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    await expect(
      world.handovers.issue(world.ids.tenant, world.ids.decider, sagaId, {
        ...exportBody(['full_name']),
        irreversible_download_acknowledged: false as unknown as true,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.TRANSFER_RECIPIENT_UNCONFIRMED });
    expect(world.prisma.rows('handover_packets')).toHaveLength(0);
  });

  it('refuses an export before the destination decision', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId } = world.addLearner();
    const saga = await world.sagas.open(world.ids.tenant, world.ids.decider, {
      direction: 'out',
      learner_id: learnerId,
      counterpart_ref: 'external/destination',
      intent_id: exportBody([]).intent_id,
    });
    await expect(
      world.handovers.issue(
        world.ids.tenant,
        world.ids.decider,
        saga.id,
        exportBody(['full_name']),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.TRANSFER_STAGE_NOT_ALLOWED });
  });

  it('a transfer-in saga cannot issue a handover packet', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const sagaId = await sourceApprovedTransferIn(world);
    await expect(
      world.handovers.issue(
        world.ids.tenant,
        world.ids.decider,
        sagaId,
        exportBody(['full_name']),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.TRANSFER_STAGE_NOT_ALLOWED });
  });
});
