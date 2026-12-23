import {
  readCaptureCapabilities,
  recordCardObservation,
  recordQrObservation,
  recordRestrictedObservation,
} from './work-leave-capture.helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
  TENANT,
  uuid,
  writtenModels,
} from './work-leave-fixture.spec-helper';

/** Q7 / J172 / O-43-1: reconciliation must not manufacture an enabling writer. */
describe('Q7 capture remains visibly unavailable without school admission', () => {
  const body = {
    intent_id: uuid(1),
    staff_id: STAFF_ID,
    direction: 'IN' as const,
    work_date: '2026-03-02',
    device_id: 'device-1',
    qr_nonce: 'test-nonce-000001',
    card_ref: 'card-1',
    read_id: 'read-0001',
    device_time: '2026-03-02T08:00:00Z',
  };

  it.each(['QR', 'CARD', 'LOCATION', 'BIOMETRIC'] as const)(
    '%s refuses with the stable code before replay, device lookup or persistence',
    async (channel) => {
      const binding = jest.fn();
      const currentHolder = jest.fn();
      const f = fakeDeps({
        ports: { qr: { binding }, card: { currentHolder } },
      });
      // A grant alone cannot admit a channel; the fixture has no setting row.
      const operation =
        channel === 'QR'
          ? recordQrObservation(f.deps, actor, body)
          : channel === 'CARD'
            ? recordCardObservation(f.deps, actor, body)
            : recordRestrictedObservation(f.deps, actor, channel, body);

      await expect(operation).rejects.toMatchObject({
        code: 'WORK_LEAVE.CAPTURE.NOT_ADMITTED',
      });
      expect(f.prisma.capture_capabilities.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: TENANT, organization_id: ORG, channel },
      });
      expect(f.audit.logAwait).toHaveBeenCalledWith(
        {
          tenantId: actor.tenantId,
          userId: actor.actorUserId,
          action: 'CREATE',
          resourceType: `work_leave_refusal:time.capture.${channel.toLowerCase()}:WORK_LEAVE.CAPTURE.NOT_ADMITTED`,
        },
        { failClosed: true },
      );
      expect(f.prisma.time_observations.findFirst).not.toHaveBeenCalled();
      expect(binding).not.toHaveBeenCalled();
      expect(currentHolder).not.toHaveBeenCalled();
      expect(f.prisma.$transaction).not.toHaveBeenCalled();
      expect(writtenModels(f.prisma)).toEqual([]);
    },
  );

  it('an empty store explicitly reports every optional channel off, without provisioning rows', async () => {
    const f = fakeDeps();
    await expect(readCaptureCapabilities(f.deps, actor, ORG)).resolves.toEqual({
      organization_id: ORG,
      channels: [
        { channel: 'MANUAL', enabled: true, requires: null },
        { channel: 'QR', enabled: false, requires: null },
        { channel: 'CARD', enabled: false, requires: null },
        {
          channel: 'LOCATION',
          enabled: false,
          requires: 'Requires impact assessment and accessible alternative',
        },
        {
          channel: 'BIOMETRIC',
          enabled: false,
          requires: 'Requires impact assessment and accessible alternative',
        },
      ],
    });
    expect(f.prisma.capture_capabilities.findMany).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, organization_id: ORG },
      take: 5,
    });
    expect(writtenModels(f.prisma)).toEqual([]);
    expect(f.prisma.$transaction).not.toHaveBeenCalled();
  });
});
