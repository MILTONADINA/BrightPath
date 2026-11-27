import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { recordRestrictedObservation } from './work-leave-capture.helper';
import { WorkLeaveRestrictedObservationDto } from './dto/work-leave-time.dto';
import {
  actor,
  fakeDeps,
  STAFF_ID,
  uuid,
} from './work-leave-fixture.spec-helper';

describe('FR-009 biometric capture defaults off and never carries templates', () => {
  it('is refused as not admitted for an ordinary tenant', async () => {
    const f = fakeDeps();
    await expect(
      recordRestrictedObservation(f.deps, actor, 'BIOMETRIC', {
        intent_id: uuid(1),
        staff_id: STAFF_ID,
        direction: 'IN',
        work_date: '2026-03-02',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.NOT_ADMITTED' });
  });

  it('a raw template field is rejected by the DTO (forbidNonWhitelisted)', async () => {
    const dto = plainToInstance(WorkLeaveRestrictedObservationDto, {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      direction: 'IN',
      work_date: '2026-03-02',
      template: 'base64...',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('template');
  });

  it('refuses without the biometric capability before reading any setting', async () => {
    const f = fakeDeps({ granted: false });
    await expect(
      recordRestrictedObservation(f.deps, actor, 'BIOMETRIC', {
        intent_id: uuid(1),
        staff_id: STAFF_ID,
        direction: 'IN',
        work_date: '2026-03-02',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED' });
    expect(f.prisma.capture_capabilities.findFirst).not.toHaveBeenCalled();
  });
});
