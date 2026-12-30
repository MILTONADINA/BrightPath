import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  assertRubricSubmissionAccess,
  saveRubricScoreAtomic,
} from './rubrics-scoring-write.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const submission = (createdBy = 'teacher-owner', subjectId = 'science') => ({
  id: 'submission-1',
  lms_assignments: {
    created_by: createdBy,
    class_id: 'class-1',
    subject_id: subjectId,
  },
});

function prismaMock() {
  return staffedAt(
    {
      assignment_submissions: { findFirst: jest.fn() },
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-a' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'teacher', organization_id: 'school-a' },
          ]),
      },
      subjects: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ department_id: 'dept-science' }),
      },
      class_subjects: { findFirst: jest.fn() },
      rubric_criteria: { findFirst: jest.fn() },
      rubric_levels: { findFirst: jest.fn() },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
      hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
      trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
      staff_subject_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      staff_departments: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'score-1' }]),
    },
    'school-a',
  ) as any;
}

const params = {
  submissionId: '00000000-0000-0000-0000-000000000001',
  tenantId: '00000000-0000-0000-0000-000000000002',
  userId: '00000000-0000-0000-0000-000000000003',
  roles: ['teacher'],
  dto: {
    criteria_id: '00000000-0000-0000-0000-000000000004',
    points_awarded: 0,
  },
};

describe('W011 rubric scoring invariants', () => {
  it('denies rubric reads to an unrelated teacher', async () => {
    const prisma = prismaMock();
    prisma.assignment_submissions.findFirst.mockResolvedValue(
      submission('another-teacher'),
    );
    prisma.class_subjects.findFirst.mockResolvedValue(null);
    await expect(
      assertRubricSubmissionAccess(prisma, {
        ...params,
        roles: ['teacher'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('preserves rubric reads for the owning teacher and tenant-wide admin', async () => {
    const ownerPrisma = prismaMock();
    ownerPrisma.assignment_submissions.findFirst.mockResolvedValue(
      submission(params.userId),
    );
    await expect(
      assertRubricSubmissionAccess(ownerPrisma, params),
    ).resolves.toBeUndefined();

    const adminPrisma = prismaMock();
    adminPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-a' },
    ]);
    adminPrisma.assignment_submissions.findFirst.mockResolvedValue(
      submission('another-teacher'),
    );
    await expect(
      assertRubricSubmissionAccess(adminPrisma, {
        ...params,
        roles: ['admin'],
      }),
    ).resolves.toBeUndefined();
  });

  it('department-binds a plain HOD to the parent assignment subject', async () => {
    const prisma = prismaMock();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'hod', organization_id: 'school-a' },
    ]);
    prisma.assignment_submissions.findFirst
      .mockResolvedValueOnce(submission('another-teacher', 'history'))
      .mockResolvedValueOnce(submission('another-teacher', 'history'))
      .mockResolvedValueOnce({ lms_assignments: { subject_id: 'history' } });
    prisma.hod_assignments.findMany.mockResolvedValue([
      { department_id: 'science-department' },
    ]);
    prisma.staff_subject_assignments.findMany.mockResolvedValue([
      { staff_id: 'history-teacher' },
    ]);
    prisma.subjects.findFirst.mockResolvedValue({
      department_id: 'history-department',
    });
    prisma.staff_departments.findMany.mockResolvedValue([
      { department_id: 'history-department' },
    ]);

    await expect(
      assertRubricSubmissionAccess(prisma, { ...params, roles: ['hod'] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects positive points for a zero-point criterion and preserves zero', async () => {
    const prisma = prismaMock();
    prisma.assignment_submissions.findFirst.mockResolvedValue(
      submission(params.userId),
    );
    prisma.rubric_criteria.findFirst.mockResolvedValue({
      id: params.dto.criteria_id,
      max_points: 0,
    });

    await expect(
      saveRubricScoreAtomic(prisma, {
        ...params,
        dto: { ...params.dto, points_awarded: 1 },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();

    const saved = await saveRubricScoreAtomic(prisma, params);
    expect(saved).toEqual({ id: 'score-1' });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('requires a selected level to belong to the submitted criterion', async () => {
    const prisma = prismaMock();
    prisma.assignment_submissions.findFirst.mockResolvedValue(
      submission(params.userId),
    );
    prisma.rubric_criteria.findFirst.mockResolvedValue({
      id: params.dto.criteria_id,
      max_points: 10,
    });
    prisma.rubric_levels.findFirst.mockResolvedValue(null);
    const dto = {
      ...params.dto,
      level_id: '00000000-0000-0000-0000-000000000005',
      points_awarded: 5,
    };
    await expect(
      saveRubricScoreAtomic(prisma, { ...params, dto }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.rubric_levels.findFirst).toHaveBeenCalledWith({
      where: {
        id: dto.level_id,
        criteria_id: params.dto.criteria_id,
        tenant_id: params.tenantId,
      },
      select: { id: true, points: true },
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('collapses two concurrent first saves onto one criterion identity', async () => {
    const prisma = prismaMock();
    prisma.assignment_submissions.findFirst.mockResolvedValue(
      submission(params.userId),
    );
    prisma.rubric_criteria.findFirst.mockResolvedValue({
      id: params.dto.criteria_id,
      max_points: 10,
    });
    const stored = new Map<string, { id: string; points_awarded: number }>();
    prisma.$queryRaw.mockImplementation(async (sql: { values: unknown[] }) => {
      await Promise.resolve();
      const key = `${sql.values[1]}:${sql.values[2]}`;
      const row = {
        id: stored.get(key)?.id ?? 'single-score-row',
        points_awarded: Number(sql.values[4]),
      };
      stored.set(key, row);
      return [row];
    });

    const results = await Promise.all([
      saveRubricScoreAtomic(prisma, {
        ...params,
        dto: { ...params.dto, points_awarded: 4 },
      }),
      saveRubricScoreAtomic(prisma, {
        ...params,
        dto: { ...params.dto, points_awarded: 6 },
      }),
    ]);

    expect(results).toHaveLength(2);
    expect(stored.size).toBe(1);
    expect([...stored.values()]).toHaveLength(1);
    expect(
      [...stored.values()].reduce((sum, row) => sum + row.points_awarded, 0),
    ).toBeLessThanOrEqual(6);
  });
});
