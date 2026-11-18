import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SecondaryCareerAssessmentService } from './secondary-career-assessment.service';
import { SecondaryCareerListService } from './secondary-career-list.service';

/**
 * SEC-F8 (INV-TENANCY-002, ADR-006): career-counselling records of every
 * school were listed to a TEACHER@school-A, and one learner's history was
 * readable by any in-tenant staff role. Each read/write is now bounded by the
 * schools of the route-authorizing staff rows.
 */
function prismaFor(
  rows: Array<{ role: string; organization_id: string | null }>,
) {
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ id: 'u1', tenant_id: 't1' }),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue(rows) },
    students: {
      findFirst: jest.fn(async ({ where }: any) => {
        const row = { id: 'stu-b', organization_id: 'school-b' };
        if (where.id !== row.id) return null;
        if (
          where.organization_id?.in &&
          !where.organization_id.in.includes(row.organization_id)
        ) {
          return null;
        }
        return row;
      }),
      count: jest.fn().mockResolvedValue(0),
    },
    guardians: { findFirst: jest.fn().mockResolvedValue(null) },
    staff: { findFirst: jest.fn().mockResolvedValue(null) },
    career_assessments: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({ id: 'ca-1' }),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    $queryRaw: jest.fn().mockResolvedValue([{ students_counseled: 0n }]),
  } as any;
}

const teacherA = [{ role: 'teacher', organization_id: 'school-a' }];

describe('SEC-F8 career-counselling records are school-scoped', () => {
  it('SEC-F8 the list is filtered to the teacher school, never tenant-wide', async () => {
    const prisma = prismaFor(teacherA);
    await new SecondaryCareerListService(prisma).listCareerAssessments(
      'u1',
      200,
    );
    expect(prisma.career_assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          students: { organization_id: { in: ['school-a'] } },
        },
      }),
    );
  });

  it('SEC-F8 the stats aggregates carry the same school predicate', async () => {
    const prisma = prismaFor(teacherA);
    await new SecondaryCareerListService(prisma).getCareerStats('u1');
    for (const [arg] of prisma.career_assessments.count.mock.calls) {
      expect(arg.where.students).toEqual({
        organization_id: { in: ['school-a'] },
      });
    }
    expect(prisma.students.count).toHaveBeenCalledWith({
      where: expect.objectContaining({ organization_id: { in: ['school-a'] } }),
    });
    const sql = prisma.$queryRaw.mock.calls[0][0];
    expect(sql.values).toContain('school-a');
  });

  it('SEC-F8 a TEACHER@A cannot read a school-B learner history', async () => {
    const prisma = prismaFor(teacherA);
    await expect(
      new SecondaryCareerAssessmentService(prisma).getCareerAssessments(
        'u1',
        'stu-b',
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.career_assessments.findMany).not.toHaveBeenCalled();
  });

  it('SEC-F8 a TEACHER@B still reads its own learner history', async () => {
    const prisma = prismaFor([
      { role: 'teacher', organization_id: 'school-b' },
    ]);
    await expect(
      new SecondaryCareerAssessmentService(prisma).getCareerAssessments(
        'u1',
        'stu-b',
        ['teacher'],
      ),
    ).resolves.toEqual([]);
  });

  it('SEC-F8 a TEACHER@A cannot write a counselling record for a school-B learner', async () => {
    const prisma = prismaFor(teacherA);
    await expect(
      new SecondaryCareerAssessmentService(prisma).createCareerAssessment(
        'u1',
        {
          student_id: 'stu-b',
          assessment_type: 'aptitude',
        } as any,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.career_assessments.create).not.toHaveBeenCalled();
  });
});

describe('SEC-F8 sibling: university applications staff list is school-scoped', () => {
  it('SEC-F8 a TEACHER@A lists only school-A applicants', async () => {
    const { SecondaryUniversityService } =
      await import('./secondary-university.service');
    const prisma = prismaFor(teacherA);
    prisma.university_applications = {
      findMany: jest.fn().mockResolvedValue([]),
    };
    await new SecondaryUniversityService(prisma).getUniversityApplications(
      'u1',
      undefined,
      undefined,
      ['teacher'],
    );
    expect(prisma.university_applications.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          students: { organization_id: { in: ['school-a'] } },
        },
      }),
    );
  });
});
