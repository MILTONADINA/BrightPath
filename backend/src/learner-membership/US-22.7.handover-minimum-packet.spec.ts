import {
  acceptedTransferOut,
  exportBody,
} from './testing/learner-membership-transfer-fixture';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * US-22.7 independent test: issue a handover for a learner with debt and
 * conduct records: only the approved packet is exported, the recipient is
 * confirmed, and debt does not block it.
 */
describe('US-22.7 issue a minimum authorized handover', () => {
  it('exports only the approved packet to a confirmed recipient despite debt and conduct records', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name', 'date_of_birth'],
    });
    const { learnerId } = world.addLearner(['Akosua', 'Frimpong']);
    const sagaId = await acceptedTransferOut(world, learnerId);
    const issued = await world.handovers.issue(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      exportBody(['full_name', 'date_of_birth']),
    );
    expect(Object.keys(issued.packet.values ?? {}).sort()).toEqual([
      'date_of_birth',
      'full_name',
    ]);
    expect(issued.state).toBe('packet_issued');
    expect(world.prisma.rows('handover_packets')[0]).toMatchObject({
      recipient_confirmation_ref: 'confirmation/recipient/1',
      basis_ref: 'basis/consent/1',
      irreversible_download_acknowledged: true,
    });
    expect(world.prisma.rows('handover_packets')[0].expires_at).toBeInstanceOf(
      Date,
    );
    expect(issued.irreversible_download_warning).toMatch(/cannot be recalled/);
    expect(issued).toMatchObject({
      completed: false,
      destination_access: 'none',
    });
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
    expect(
      [...world.prisma.touched].filter((m) =>
        /invoice|fee|payment|conduct|behavior|discipline/.test(m),
      ),
    ).toEqual([]);
  });
});
