import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { assertAssessmentPublishBatch } from './grades-assessment-publish-authz.helper';

describe('assertAssessmentPublishBatch', () => {
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  function mockTx(overrides: Record<string, unknown> = {}) {
    return {
      $queryRaw: jest.fn().mockResolvedValue([
        { id: 'assessment-science-tag', status: 'verified' },
        { id: 'assessment-second-tag', status: 'verified' },
      ]),
      assessments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'assessment-science-tag',
          class_section_id: null,
          subject_id: 'subject-science-tag',
        }),
      },
      user_roles: {
        findMany: jest.fn().mockResolvedValue(
          ['hod', 'admin', 'principal', 'exam_officer'].map((role) => ({
            role,
            organization_id: null,
          })),
        ),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      hod_assignments: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ department_id: 'dept-science-tag' }]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      subjects: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ department_id: 'dept-science-tag' }),
      },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
      trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
      staff_subject_assignments: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ staff_id: 'staff-subject-tag' }]),
      },
      staff_departments: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ department_id: 'dept-science-tag' }]),
      },
      ...overrides,
    } as any;
  }

  it('rejects the whole batch when an HOD targets another department', async () => {
    const tx = mockTx({
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { id: 'assessment-history-tag', status: 'verified' },
        ]),
      assessments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'assessment-history-tag',
          class_section_id: null,
          subject_id: 'subject-history-tag',
        }),
      },
      subjects: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ department_id: 'dept-history-tag' }),
      },
      staff_departments: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ department_id: 'dept-history-tag' }]),
      },
    });
    await expect(
      assertAssessmentPublishBatch(tx, audit, {
        assessmentIds: ['assessment-history-tag'],
        tenantId: 'tenant-tag',
        userId: 'science-hod-tag',
        roles: ['hod'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('preserves publishing by an HOD for assessments in their department', async () => {
    const tx = mockTx();
    const ids = await assertAssessmentPublishBatch(tx, audit, {
      assessmentIds: ['assessment-science-tag', 'assessment-second-tag'],
      tenantId: 'tenant-tag',
      userId: 'science-hod-tag',
      roles: ['hod'],
    });
    expect(ids).not.toHaveLength(0);
    expect(ids).toEqual(['assessment-science-tag', 'assessment-second-tag']);
  });

  it.each(['admin', 'principal', 'exam_officer'])(
    'preserves the tenant-wide %s publishing path',
    async (role) => {
      const tx = mockTx({
        $queryRaw: jest
          .fn()
          .mockResolvedValue([
            { id: 'assessment-science-tag', status: 'verified' },
          ]),
      });
      await expect(
        assertAssessmentPublishBatch(tx, audit, {
          assessmentIds: ['assessment-science-tag'],
          tenantId: 'tenant-tag',
          userId: `${role}-actor-tag`,
          roles: [role],
        }),
      ).resolves.toEqual(['assessment-science-tag']);
      expect(tx.hod_assignments.findMany).not.toHaveBeenCalled();
    },
  );

  it('rejects draft assessments instead of skipping approval states', async () => {
    const tx = mockTx({
      $queryRaw: jest
        .fn()
        .mockResolvedValue([{ id: 'assessment-draft-tag', status: 'draft' }]),
    });
    await expect(
      assertAssessmentPublishBatch(tx, audit, {
        assessmentIds: ['assessment-draft-tag'],
        tenantId: 'tenant-tag',
        userId: 'admin-tag',
        roles: ['admin'],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.assessments.findFirst).not.toHaveBeenCalled();
  });

  it('fails before authorization when any requested assessment is absent', async () => {
    const tx = mockTx({
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { id: 'assessment-science-tag', status: 'verified' },
        ]),
    });
    await expect(
      assertAssessmentPublishBatch(tx, audit, {
        assessmentIds: ['assessment-science-tag', 'missing-assessment-tag'],
        tenantId: 'tenant-tag',
        userId: 'admin-tag',
        roles: ['admin'],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.assessments.findFirst).not.toHaveBeenCalled();
  });
});
