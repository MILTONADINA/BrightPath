import { recordQrObservation } from './work-leave-capture.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  STAFF_ID,
  uuid,
} from './work-leave-fixture.spec-helper';

const scan = {
  intent_id: uuid(1),
  staff_id: STAFF_ID,
  direction: 'IN' as const,
  work_date: '2026-03-02',
  device_id: 'KIOSK-1',
  qr_nonce: 'nonce-0123456789abcdef',
  device_time: '2026-03-02T07:40:00Z',
};
const enabled = {
  id: uuid(3),
  enabled: true,
  impact_assessment_id: null,
  accessible_alternative_id: null,
};

describe('FR-006 QR capture cannot be copied, replayed or rebound', () => {
  it('is refused as not admitted while the channel is off (the default)', async () => {
    const f = fakeDeps();
    await expect(
      recordQrObservation(f.deps, actor, scan),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.NOT_ADMITTED' });
    expect(f.prisma.time_observations.create).not.toHaveBeenCalled();
  });

  it('without an approved device/identity binding no trusted event is created', async () => {
    const f = fakeDeps();
    f.prisma.capture_capabilities.findFirst.mockResolvedValue(enabled);
    await expect(
      recordQrObservation(f.deps, actor, scan),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.UNTRUSTED' });
    expect(f.prisma.time_observations.create).not.toHaveBeenCalled();
    expect(
      auditedTypes(f.audit).some((t) => t.includes('untrusted_device')),
    ).toBe(true);
  });

  it('a replayed nonce is untrusted even with a valid binding', async () => {
    const f = fakeDeps({
      ports: {
        qr: {
          binding: async () => ({
            boundDeviceId: 'KIOSK-1',
            boundStaffId: STAFF_ID,
          }),
        },
      },
    });
    f.prisma.capture_capabilities.findFirst.mockResolvedValue(enabled);
    f.prisma.time_observations.findFirst.mockImplementation(
      async (a: { where: { capture_nonce?: string } }) =>
        a.where.capture_nonce ? { id: uuid(9) } : null,
    );
    await expect(
      recordQrObservation(f.deps, actor, scan),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.UNTRUSTED' });
  });

  it('a bound scan uses server time and records the device skew', async () => {
    const f = fakeDeps({
      ports: {
        qr: {
          binding: async () => ({
            boundDeviceId: 'KIOSK-1',
            boundStaffId: STAFF_ID,
          }),
        },
      },
    });
    f.prisma.capture_capabilities.findFirst.mockResolvedValue(enabled);
    await recordQrObservation(f.deps, actor, scan);
    const data = f.prisma.time_observations.create.mock.calls[0][0].data;
    expect(data.source).toBe('QR');
    expect(typeof data.device_skew_ms).toBe('number');
    expect(data.observed_at).not.toEqual(new Date(scan.device_time));
  });
});
