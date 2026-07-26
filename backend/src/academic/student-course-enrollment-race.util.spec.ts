import { Prisma } from '@prisma/client';
import { insertEnrollmentIdempotent } from './student-course-enrollment-race.util';

const p2002 = new Prisma.PrismaClientKnownRequestError('dup', {
  code: 'P2002',
  clientVersion: 'test',
});

// R45: the enrol paths do a non-atomic findFirst→create; the active-unique index
// makes a concurrent second insert raise P2002, and the loser must return the
// winner's committed row idempotently — not a 500 or a duplicate.
describe('insertEnrollmentIdempotent (R45 — enrolment race)', () => {
  const naturalKey = {
    tenant_id: 't1',
    student_id: 's1',
    course_id: 'c1',
    semester_id: null,
  };
  const createArgs = { data: { ...naturalKey, status: 'enrolled' } };

  it('returns the created row on the happy path (no re-fetch)', async () => {
    const prisma = {
      student_course_enrollments: {
        create: jest.fn().mockResolvedValue({ id: 'e1' }),
        findFirst: jest.fn(),
      },
    } as never;
    const r = await insertEnrollmentIdempotent(prisma, createArgs, naturalKey);
    expect(r).toEqual({ id: 'e1' });
    expect(
      (prisma as any).student_course_enrollments.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('on P2002 returns the concurrent winner idempotently', async () => {
    const prisma = {
      student_course_enrollments: {
        create: jest.fn().mockRejectedValue(p2002),
        findFirst: jest.fn().mockResolvedValue({ id: 'winner' }),
      },
    } as never;
    const r = await insertEnrollmentIdempotent(prisma, createArgs, naturalKey);
    expect(r).toEqual({ id: 'winner' });
    expect(
      (prisma as any).student_course_enrollments.findFirst,
    ).toHaveBeenCalledWith({
      where: naturalKey,
      select: undefined,
    });
  });

  it('rethrows a non-P2002 error unchanged', async () => {
    const prisma = {
      student_course_enrollments: {
        create: jest.fn().mockRejectedValue(new Error('boom')),
        findFirst: jest.fn(),
      },
    } as never;
    await expect(
      insertEnrollmentIdempotent(prisma, createArgs, naturalKey),
    ).rejects.toThrow('boom');
  });

  it('rethrows P2002 if the winner cannot be re-fetched (edge)', async () => {
    const prisma = {
      student_course_enrollments: {
        create: jest.fn().mockRejectedValue(p2002),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    } as never;
    await expect(
      insertEnrollmentIdempotent(prisma, createArgs, naturalKey),
    ).rejects.toBe(p2002);
  });
});
