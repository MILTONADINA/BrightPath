import { APP_ROLES } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveMaterialAudienceForCaller,
  resolveMaterialClassIdsForCaller,
} from './lms-material-access.helper';

describe('lms material audiences satisfy INV-TRUTH-004', () => {
  const tenantId = 'tenant-1';
  let prisma: any;

  const cap = <T>(rows: T[], query: { take?: number }): T[] =>
    query.take === undefined ? rows : rows.slice(0, query.take);

  beforeEach(() => {
    prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }) },
      student_guardians: { findMany: jest.fn().mockResolvedValue([]) },
      student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      student_course_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
    };
  });

  const p = () => prisma as PrismaService;

  it('keeps a valid class after 1000 enrolment rows filtered from the audience', async () => {
    const enrollments = [
      ...Array.from({ length: 1000 }, () => ({ class_sections: null })),
      { class_sections: { class_id: 'class-late' } },
    ];
    prisma.student_enrollments.findMany.mockImplementation((query: any) =>
      cap(enrollments, query),
    );

    await expect(
      resolveMaterialClassIdsForCaller(p(), 'student-user', tenantId, [
        APP_ROLES.STUDENT,
      ]),
    ).resolves.toContain('class-late');
  });

  it('keeps a distinct course beyond the former 1000-row enrolment cap', async () => {
    const courseEnrollments = [
      ...Array.from({ length: 1000 }, () => ({ course_id: 'course-1' })),
      { course_id: 'course-late' },
    ];
    prisma.student_course_enrollments.findMany.mockImplementation(
      (query: any) => cap(courseEnrollments, query),
    );

    const audience = await resolveMaterialAudienceForCaller(
      p(),
      'student-user',
      tenantId,
      [APP_ROLES.STUDENT],
    );

    expect(audience?.courseIds).toContain('course-late');
  });

  it('keeps a linked child beyond the former 100-row guardian cap', async () => {
    const links = [
      ...Array.from({ length: 100 }, () => ({ student_id: 'student-1' })),
      { student_id: 'student-late' },
    ];
    prisma.student_guardians.findMany.mockImplementation((query: any) =>
      cap(links, query),
    );
    prisma.student_enrollments.findMany.mockImplementation((query: any) =>
      query.where.student_id.in.includes('student-late')
        ? [{ class_sections: { class_id: 'class-late' } }]
        : [],
    );

    await expect(
      resolveMaterialClassIdsForCaller(p(), 'guardian-user', tenantId, [
        APP_ROLES.PARENT,
      ]),
    ).resolves.toContain('class-late');
  });
});
