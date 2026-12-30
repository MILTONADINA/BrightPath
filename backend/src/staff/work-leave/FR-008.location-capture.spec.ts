import {
  readCaptureCapabilities,
  recordRestrictedObservation,
} from './work-leave-capture.helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
  uuid,
} from './work-leave-fixture.spec-helper';

describe('FR-008 work-location evidence defaults off', () => {
  it('a location observation is refused as not admitted with no capability row', async () => {
    const f = fakeDeps();
    await expect(
      recordRestrictedObservation(f.deps, actor, 'LOCATION', {
        intent_id: uuid(1),
        staff_id: STAFF_ID,
        direction: 'IN',
        work_date: '2026-03-02',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.NOT_ADMITTED' });
    expect(f.prisma.time_observations.create).not.toHaveBeenCalled();
  });

  it('an enabled row without both approval ids is still refused', async () => {
    const f = fakeDeps();
    f.prisma.capture_capabilities.findFirst.mockResolvedValue({
      id: uuid(3),
      enabled: true,
      impact_assessment_id: 'IA-1',
      accessible_alternative_id: null,
    });
    await expect(
      recordRestrictedObservation(f.deps, actor, 'LOCATION', {
        intent_id: uuid(1),
        staff_id: STAFF_ID,
        direction: 'IN',
        work_date: '2026-03-02',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.NOT_ADMITTED' });
  });

  it('settings report every channel except manual as off by default with the approval requirement', async () => {
    const f = fakeDeps();
    const out = await readCaptureCapabilities(f.deps, actor, ORG);
    const byChannel = Object.fromEntries(
      out.channels.map((c) => [c.channel, c]),
    );
    expect(byChannel.LOCATION).toMatchObject({
      enabled: false,
      requires: 'Requires impact assessment and accessible alternative',
    });
    expect(byChannel.QR.enabled).toBe(false);
  });
});
