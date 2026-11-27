import { recordManualObservation } from './work-leave-time.helper';
import { recordRestrictedObservation } from './work-leave-capture.helper';
import {
  actor,
  fakeDeps,
  STAFF_ID,
  uuid,
} from './work-leave-fixture.spec-helper';

describe('US-43.5 location and biometric monitoring are off unless separately justified', () => {
  it('ordinary attendance (manual) records no location and reads no capture setting', async () => {
    const f = fakeDeps();
    await recordManualObservation(f.deps, actor, {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      direction: 'IN',
      work_date: '2026-03-02',
      observed_at: '2026-03-02T07:45:00Z',
      uncertainty_seconds: 0,
      entry_reason: 'Register',
    });
    const data = f.prisma.time_observations.create.mock.calls[0][0].data;
    expect(data.capture_capability_id).toBeUndefined();
    expect(f.prisma.capture_capabilities.findFirst).not.toHaveBeenCalled();
  });

  it.each(['LOCATION', 'BIOMETRIC'] as const)(
    '%s is refused with no success path by default',
    async (channel) => {
      const f = fakeDeps();
      await expect(
        recordRestrictedObservation(f.deps, actor, channel, {
          intent_id: uuid(2),
          staff_id: STAFF_ID,
          direction: 'IN',
          work_date: '2026-03-02',
        }),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.NOT_ADMITTED' });
      expect(f.prisma.time_observations.create).not.toHaveBeenCalled();
    },
  );
});
