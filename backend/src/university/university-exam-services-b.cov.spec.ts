import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  loadSeatPlanInputs,
  MAX_PLAN_CANDIDATES,
} from './university-exam-seat-plan.helper';
import { UniversityExamSeatsService } from './university-exam-seats.service';
import { UniversityExamSlipsService } from './university-exam-slips.service';

jest.mock('./university-exam-clock.helper', () => ({
  examClockFor: jest
    .fn()
    .mockResolvedValue({
      registered_local_time: 'lt',
      clock_timezone: 'UTC',
      registered_instant: new Date(0),
    }),
}));

const ctx = {
  tenantId: 't',
  userId: 'u',
  roleRows: [],
  organizationScope: { tenantWide: true, organizationIds: [] },
} as never;
const p2002 = Object.assign(new Error('dup'), { code: 'P2002' });

describe('loadSeatPlanInputs bounds', () => {
  const slot = {
    timetable_id: 'tt',
    exam_period_id: 'ep',
    exam_venue_id: 'ev',
  };
  const mk = (over: Record<string, any> = {}) => ({
    university_exam_venues: {
      findFirst: jest.fn().mockResolvedValue({ capacity: 10, is_active: true }),
    },
    university_exam_registrations: {
      findMany: jest.fn().mockResolvedValue([{ id: 'r1' }]),
    },
    university_exam_invigilators: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { staff_id: 'b' },
          { staff_id: 'a' },
          { staff_id: 'a' },
        ]),
    },
    ...over,
  });

  it('404s for a venue outside the tenant and refuses unusable venues or slots', async () => {
    const none = mk({
      university_exam_venues: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      loadSeatPlanInputs(none as never, 't', slot),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      none.university_exam_venues.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'ev', tenant_id: 't' });
    for (const v of [
      { capacity: 10, is_active: false },
      { capacity: 0, is_active: true },
    ]) {
      const tx = mk({
        university_exam_venues: { findFirst: jest.fn().mockResolvedValue(v) },
      });
      await expect(
        loadSeatPlanInputs(tx as never, 't', slot),
      ).rejects.toBeInstanceOf(ConflictException);
    }
    await expect(
      loadSeatPlanInputs(mk() as never, 't', { ...slot, exam_period_id: null }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses an over-large candidate set and returns deduplicated sorted staff', async () => {
    const big = mk({
      university_exam_registrations: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            Array.from({ length: MAX_PLAN_CANDIDATES + 1 }, (_, i) => ({
              id: `r${i}`,
            })),
          ),
      },
    });
    await expect(loadSeatPlanInputs(big as never, 't', slot)).rejects.toThrow(
      /at most 80 candidates/,
    );
    const pool = mk({
      university_exam_invigilators: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            Array.from({ length: 101 }, (_, i) => ({ staff_id: `s${i}` })),
          ),
      },
    });
    await expect(loadSeatPlanInputs(pool as never, 't', slot)).rejects.toThrow(
      /too large/,
    );
    const ok = mk();
    expect(await loadSeatPlanInputs(ok as never, 't', slot)).toMatchObject({
      capacity: 10,
      candidateIds: ['r1'],
      staffIds: ['a', 'b'],
    });
    expect(
      ok.university_exam_registrations.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't',
      exam_period_id: 'ep',
      status: 'approved',
    });
  });
});

describe('UniversityExamSeatsService', () => {
  const dto = {
    intent_id: 'i',
    registration_id: 'r1',
    seat_number: 3,
  } as never;
  const mk = () => {
    const prisma = {
      university_exam_timetable: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            id: 's1',
            exam_period_id: 'ep',
            exam_venue_id: 'ev',
            published_at: new Date(),
          }),
      },
      university_exam_venues: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ capacity: 10, is_active: true }),
      },
      university_exam_registrations: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ exam_period_id: 'ep', status: 'approved' }),
      },
      university_exam_seat_reservations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    return { prisma, svc: new UniversityExamSeatsService(prisma as never) };
  };

  it('on a unique race returns the winner, refuses when none exists, and rethrows others', async () => {
    const { prisma, svc } = mk();
    const m = prisma.university_exam_seat_reservations;
    m.create.mockRejectedValue(p2002);
    m.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        timetable_id: 's1',
        registration_id: 'r1',
        seat_number: 3,
      });
    expect(await svc.reserveSeat(ctx, 's1', dto)).toMatchObject({
      seat_number: 3,
    });
    m.findFirst.mockResolvedValue(null);
    await expect(svc.reserveSeat(ctx, 's1', dto)).rejects.toThrow(
      'already reserved',
    );
    const boom = new Error('boom');
    m.create.mockRejectedValue(boom);
    await expect(svc.reserveSeat(ctx, 's1', dto)).rejects.toBe(boom);
  });

  it('404s for a venue or registration outside the tenant', async () => {
    const { prisma, svc } = mk();
    prisma.university_exam_venues.findFirst.mockResolvedValue(null);
    await expect(svc.reserveSeat(ctx, 's1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(
      prisma.university_exam_venues.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'ev', tenant_id: 't' });
    const b = mk();
    b.prisma.university_exam_registrations.findFirst.mockResolvedValue(null);
    await expect(b.svc.reserveSeat(ctx, 's1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(
      b.prisma.university_exam_registrations.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'r1', tenant_id: 't' });
    expect(
      b.prisma.university_exam_seat_reservations.create,
    ).not.toHaveBeenCalled();
  });
});

describe('UniversityExamSlipsService', () => {
  const dto = { intent_id: 'i' } as never;
  const mk = (
    reg: unknown = { id: 'r1', status: 'approved', student_id: 'st' },
  ) => {
    const prisma: Record<string, any> = {
      university_exam_slips: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      university_exam_registrations: {
        findFirst: jest.fn().mockResolvedValue(reg),
      },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    return { prisma, svc: new UniversityExamSlipsService(prisma as never) };
  };

  it('refuses a registration with no learner recipient', async () => {
    const { prisma, svc } = mk({
      id: 'r1',
      status: 'approved',
      student_id: null,
    });
    await expect(svc.issueSlip(ctx, 'r1', dto)).rejects.toThrow(
      'no learner recipient',
    );
    expect(prisma.university_exam_slips.create).not.toHaveBeenCalled();
  });

  it('after a unique violation returns the winning slip, or rethrows', async () => {
    const violation = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });
    const { prisma, svc } = mk();
    prisma.university_exam_slips.create.mockRejectedValue(violation);
    prisma.university_exam_slips.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ registration_id: 'r1' });
    expect(await svc.issueSlip(ctx, 'r1', dto)).toEqual({
      registration_id: 'r1',
    });
    prisma.university_exam_slips.findFirst.mockResolvedValue(null);
    await expect(svc.issueSlip(ctx, 'r1', dto)).rejects.toBe(violation);
    expect(
      prisma.university_exam_slips.findFirst.mock.calls[1][0].where,
    ).toEqual({ tenant_id: 't', intent_id: 'i' });
  });
});
