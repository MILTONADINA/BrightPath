import { GradesEnrollmentsController } from './grades-enrollments.controller';
import { mapEnrollmentRow } from './grades-enrollments-mapping.helper';
import { GradesEnrollmentsService } from './grades-enrollments.service';
import type { PrismaService } from '../prisma/prisma.service';

/** STRUCT-TERM-003: the bound academic-period version is in the response. */

const VERSION = '33333333-3333-4333-8333-333333333333';
const row = (over: object = {}) => ({
  id: 'e1',
  student_id: 's1',
  course_id: 'c1',
  status: 'enrolled',
  grade: null,
  enrollment_date: new Date('2026-02-01T00:00:00Z'),
  created_at: new Date('2026-02-01T00:00:00Z'),
  courses: null,
  ...over,
});

/** A prisma fake that returns only the columns the query selected. */
function service(stored: Record<string, unknown>) {
  const pick = (args: { select: object }) =>
    Object.fromEntries(
      Object.keys(args.select).map((key) => [key, stored[key]]),
    );
  const prisma = {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }) },
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: null }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    grading_systems: { findMany: jest.fn().mockResolvedValue([]) },
    student_course_enrollments: {
      findMany: jest.fn((args: { select: object }) =>
        Promise.resolve([pick(args)]),
      ),
      count: jest.fn().mockResolvedValue(1),
    },
  };
  return new GradesEnrollmentsService(prisma as object as PrismaService);
}

const listed = async (stored: Record<string, unknown>) => {
  const controller = new GradesEnrollmentsController(service(stored));
  const page = await controller.listEnrollments('s1', {}, {
    user: { sub: 'u1' },
  } as Parameters<GradesEnrollmentsController['listEnrollments']>[2]);
  return page.data[0];
};

describe('STRUCT-TERM-003 the bound period version in the response', () => {
  it('returns the version an enrolment is bound to', async () => {
    const answer = await listed(row({ academic_period_version_id: VERSION }));
    expect(answer.academic_period_version_id).toBe(VERSION);
  });

  it('returns no such field for an unbound enrolment, as before', async () => {
    const answer = await listed(row({ academic_period_version_id: null }));
    expect(answer).not.toHaveProperty('academic_period_version_id');
    expect(mapEnrollmentRow(row(), null)).not.toHaveProperty(
      'academic_period_version_id',
    );
  });
});
