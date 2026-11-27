import { ConflictException, NotFoundException } from '@nestjs/common';
import { proposeSeatPlanTx } from './university-exam-seat-plan-propose.helper';

const args = {
  tenantId: 'tenant-1',
  userId: 'user-1',
  slotId: 'slot-1',
  dto: { invigilators_required: 1 } as never,
};

describe('proposeSeatPlanTx', () => {
  it('answers not found when the slot is outside the tenant', async () => {
    const tx = {
      university_exam_timetable: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(proposeSeatPlanTx(tx as never, args)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('refuses a slot that is not published', async () => {
    const tx = {
      university_exam_timetable: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            id: 'slot-1',
            published_at: null,
            exam_venue_id: 'v',
            exam_period_id: 'p',
          }),
      },
    };
    await expect(proposeSeatPlanTx(tx as never, args)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('refuses a published slot with no venue', async () => {
    const tx = {
      university_exam_timetable: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'slot-1',
          published_at: new Date(),
          exam_venue_id: null,
          exam_period_id: 'p',
        }),
      },
    };
    await expect(proposeSeatPlanTx(tx as never, args)).rejects.toThrow(
      'Slot has no venue',
    );
  });
});
