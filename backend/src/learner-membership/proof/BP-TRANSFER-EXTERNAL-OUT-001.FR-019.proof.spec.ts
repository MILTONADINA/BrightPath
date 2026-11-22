import { randomUUID } from 'crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../../common/errors/error-codes';
import { LearnerMembershipTransferExportDto } from '../dto/learner-membership-transfer.dto';
import {
  acceptedTransferOut,
  exportBody,
} from '../testing/learner-membership-transfer-fixture';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-TRANSFER-EXTERNAL-OUT-001 / FR-019: one minimum handover to a confirmed
 * recipient with basis, expiry and an irreversible-download warning; debt and
 * unapproved evidence never travel and never block.
 */
describe('BP-TRANSFER-EXTERNAL-OUT-001 FR-019 minimum external handover', () => {
  it.each([
    ['recipient_confirmation_ref', undefined],
    ['basis_ref', undefined],
    ['expires_at', 'not-a-date'],
    ['irreversible_download_acknowledged', false],
    ['fields', []],
    ['intent_id', 'x'],
  ])(
    'BP-TRANSFER-EXTERNAL-OUT-001 FR-019: an export body with %s=%s is rejected before the service',
    async (key, value) => {
      const body = { ...exportBody(['full_name']), [key]: value };
      const errors = await validate(
        plainToInstance(LearnerMembershipTransferExportDto, body),
        { whitelist: true, forbidNonWhitelisted: true },
      );
      expect({ key, rejected: errors.some((e) => e.property === key) }).toEqual(
        { key, rejected: true },
      );
    },
  );

  it('BP-TRANSFER-EXTERNAL-OUT-001 FR-019: planted financial, clinical and conduct columns on the learner row never reach the packet, and debt does not block issuing', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name', 'date_of_birth'],
    });
    const { learnerId } = world.addLearner(['Ama', 'Mensah']);
    Object.assign(
      world.prisma.rows('students').find((s) => s.id === learnerId) ?? {},
      {
        // 13-digit sentinels: no UUID group or ISO timestamp holds 13 digits,
        // so a random id can never contain one (a 4-digit value once matched
        // a random tenant UUID and failed the receipt).
        fee_balance: 9876543210123,
        medical_conditions: 'sickle-cell-marker',
        conduct_notes: 'detention-marker',
        library_fines: 4321098765432,
      },
    );
    const sagaId = await acceptedTransferOut(world, learnerId);
    const issued = await world.handovers.issue(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      exportBody(['full_name', 'date_of_birth']),
    );
    expect(Object.keys(issued.packet.values).sort()).toEqual([
      'date_of_birth',
      'full_name',
    ]);
    const stored =
      JSON.stringify(world.prisma.tables.handover_packets) +
      JSON.stringify(issued);
    for (const secret of [
      '9876543210123',
      'sickle-cell-marker',
      'detention-marker',
      '4321098765432',
      'fee_balance',
      'medical_conditions',
      'conduct_notes',
      'library_fines',
    ])
      expect(stored).not.toContain(secret);
    expect(issued.state).toBe('packet_issued');
  });

  it.each([
    'fee_balance',
    'medical_conditions',
    'conduct_notes',
    'library_fines',
    'guardian_phone',
    'constructor',
  ])(
    'BP-TRANSFER-EXTERNAL-OUT-001 FR-019: requesting the unapproved field %s is refused and no packet row exists',
    async (field) => {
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
          exportBody(['full_name', field]),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.TRANSFER_PACKET_FIELD_NOT_APPROVED,
      });
      expect(world.prisma.rows('handover_packets')).toHaveLength(0);
    },
  );

  it('BP-TRANSFER-EXTERNAL-OUT-001 FR-019: the stored packet keeps recipient confirmation, basis, expiry and acknowledgement, and the response carries the warning', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    const body = exportBody(['full_name']);
    const issued = await world.handovers.issue(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      body,
    );
    expect(world.prisma.rows('handover_packets')[0]).toMatchObject({
      recipient_confirmation_ref: body.recipient_confirmation_ref,
      basis_ref: body.basis_ref,
      irreversible_download_acknowledged: true,
    });
    expect(
      new Date(
        world.prisma.rows('handover_packets')[0].expires_at as Date,
      ).toISOString(),
    ).toBe(new Date(body.expires_at).toISOString());
    expect(issued.irreversible_download_warning).toMatch(
      /irreversible|cannot be undone|cannot be recalled/i,
    );
  });

  it('BP-TRANSFER-EXTERNAL-OUT-001 FR-019: a sibling school or a holder without the issue capability cannot issue a packet', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const { learnerId } = world.addLearner();
    const sagaId = await acceptedTransferOut(world, learnerId);
    const sibling = randomUUID();
    world.grants.grant(sibling, 'transfer.out.issue', world.ids.sibling);
    await expect(
      world.handovers.issue(
        world.ids.tenant,
        sibling,
        sagaId,
        exportBody(['full_name']),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
    });
    await expect(
      world.handovers.issue(
        world.ids.tenant,
        randomUUID(),
        sagaId,
        exportBody(['full_name']),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    expect(world.prisma.rows('handover_packets')).toHaveLength(0);
  });
});
