import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  assertAssessmentReadable,
  findReadableAssessments,
  findReadableGrades,
  getReadableStatistics,
} from './assessment-read.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const assessment = (id: string) => ({
  id,
  class_section_id: 'class-science',
  subject_id: 'subject-science',
  created_at: new Date(
    `2026-01-${String((Number(id.slice(1)) % 28) + 1).padStart(2, '0')}T00:00:00Z`,
  ),
  due_date: new Date('2026-08-01T00:00:00Z'),
});

const teachingAssignment = () => ({
  class_section_id: 'class-science-section',
  subject_id: 'subject-science',
  class_sections: {
    id: 'class-science-section',
    class_id: 'class-science',
    name: 'Science',
    class_teacher_id: null,
    grade_levels: null,
    programs: null,
    classes: {
      organization_id: 'school-1',
      class_teacher_id: null,
    },
    _count: { student_enrollments: 0 },
  },
  subjects: {
    id: 'subject-science',
    name: 'Science',
    code: 'SCI',
    category: null,
  },
});

function prismaMock() {
  return staffedAt(
    {
      assessments: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          { role: 'admin', organization_id: null },
          { role: 'teacher', organization_id: null },
          { role: 'class_teacher', organization_id: null },
          { role: 'hod', organization_id: null },
        ]),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-1' }),
      },
      grades: { findMany: jest.fn(), count: jest.fn() },
      class_subjects: { findMany: jest.fn().mockResolvedValue([]) },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
      hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
      trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
      subjects: { findFirst: jest.fn().mockResolvedValue(null) },
      $queryRaw: jest.fn(),
    },
    'school-1',
  ) as any;
}

describe('W011 assessment read policy', () => {
  it('limits a class_teacher list to assigned class/subject pairs and exposes continuation metadata', async () => {
    const prisma = prismaMock();
    prisma.class_subjects.findMany.mockResolvedValue([
      {
        class_section_id: 'section-science',
        subject_id: 'subject-science',
        class_sections: {
          classes: { organization_id: 'school-1' },
          id: 'section-science',
          class_id: 'class-science',
        },
      },
    ]);
    const rows = Array.from({ length: 101 }, (_, index) =>
      assessment(`a${index + 1}`),
    );
    prisma.assessments.count.mockResolvedValue(101);
    prisma.assessments.findMany.mockResolvedValue(rows);

    const page = await findReadableAssessments(
      prisma,
      'tenant-1',
      { limit: 100 },
      { userId: 'class-teacher-1', roles: ['class_teacher'] },
    );

    expect(page.data.length).toBeGreaterThan(0);
    expect(page.data).toHaveLength(100);
    expect(page.meta).toMatchObject({ total: 101, hasMore: true, limit: 100 });
    expect(page.meta.nextCursor).toEqual(expect.any(String));
    const query = prisma.assessments.findMany.mock.calls[0][0];
    expect(query.take).toBe(101);
    const where = query.where;
    expect(where).toEqual({
      tenant_id: 'tenant-1',
      OR: [
        {
          class_section_id: 'class-science',
          subject_id: 'subject-science',
        },
      ],
    });
  });

  it('denies an unrelated teacher before exposing another class grade roster', async () => {
    const prisma = prismaMock();
    prisma.assessments.findFirst.mockResolvedValue({
      id: 'assessment-history',
      class_section_id: 'class-history',
      subject_id: 'subject-history',
    });
    prisma.class_subjects.findMany.mockResolvedValue([]);

    await expect(
      findReadableGrades(prisma, 'assessment-history', 'tenant-1', {
        userId: 'science-teacher',
        roles: ['teacher'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('preserves an assigned teacher grade read and paginates every tagged row', async () => {
    const prisma = prismaMock();
    prisma.assessments.findFirst.mockResolvedValue(assessment('a1'));
    prisma.class_subjects.findMany.mockResolvedValue([teachingAssignment()]);
    const grades = Array.from({ length: 3 }, (_, index) => ({
      id: `grade-tag-${index + 1}`,
      created_at: new Date(`2026-01-0${index + 1}T00:00:00Z`),
    }));
    prisma.grades.count.mockResolvedValue(3);
    prisma.grades.findMany.mockResolvedValue(grades);

    const page = await findReadableGrades(
      prisma,
      'a1',
      'tenant-1',
      { userId: 'teacher-1', roles: ['teacher'] },
      2,
    );

    expect(page.data.length).toBeGreaterThan(0);
    expect(page.data.map((row: { id: string }) => row.id)).toEqual([
      'grade-tag-1',
      'grade-tag-2',
    ]);
    expect(page.meta).toMatchObject({ total: 3, hasMore: true });
  });

  it.each(['grades', 'statistics'])(
    '%s returns 404 for a stale assessment id',
    async (kind) => {
      const prisma = prismaMock();
      prisma.assessments.findFirst.mockResolvedValue(null);
      const call =
        kind === 'grades'
          ? findReadableGrades(prisma, 'missing-assessment', 'tenant-1', {
              userId: 'admin-1',
              roles: ['admin'],
            })
          : getReadableStatistics(prisma, 'missing-assessment', 'tenant-1', {
              userId: 'admin-1',
              roles: ['admin'],
            });
      await expect(call).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.grades.findMany).not.toHaveBeenCalled();
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    },
  );

  it('preserves genuine zero statistics after an admin-authorized existence check', async () => {
    const prisma = prismaMock();
    prisma.assessments.findFirst.mockResolvedValue(assessment('a1'));
    prisma.$queryRaw.mockResolvedValue([
      {
        count: 0n,
        average: null,
        highest: null,
        lowest: null,
        passed: 0n,
        passing_marks: 50,
      },
    ]);
    const result = await getReadableStatistics(prisma, 'a1', 'tenant-1', {
      userId: 'admin-1',
      roles: ['admin'],
    });
    expect(result).toEqual({
      count: 0,
      passed: 0,
      failed: 0,
      average: 0,
      failRate: 0,
      passRate: 0,
      highest: 0,
      lowest: 0,
      passThreshold: 50,
      passThresholdConfigured: true,
    });
  });

  it('keeps a plain HOD out of another department assessment', async () => {
    const prisma = prismaMock();
    prisma.assessments.findFirst.mockResolvedValue({
      id: 'history-assessment',
      class_section_id: 'history-class',
      subject_id: 'history-subject',
    });
    prisma.hod_assignments.findMany.mockResolvedValue([
      {
        id: 'science-headship',
        department_id: 'science-department',
        created_at: new Date('2026-01-01T00:00:00Z'),
      },
    ]);
    prisma.subjects.findFirst.mockResolvedValue({
      department_id: 'history-department',
    });

    await expect(
      assertAssessmentReadable(prisma, 'history-assessment', 'tenant-1', {
        userId: 'science-hod',
        roles: ['hod'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
