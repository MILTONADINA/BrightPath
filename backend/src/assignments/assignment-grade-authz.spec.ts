import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  assertCanGradeAssignment,
  assertStudentEnrolledInAssignmentClass,
  assertSubmissionGradable,
  isPrivilegedGrader,
} from './assignment-grade-authz';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

describe('assignment-grade-authz', () => {
  let prisma: any;

  beforeEach(() => {
    prisma = staffedAt(
      {
        class_subjects: { findFirst: jest.fn() },
        student_enrollments: { findFirst: jest.fn() },
        assignment_submissions: { findFirst: jest.fn() },
        classes: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ organization_id: 'school-1' }),
        },
        user_roles: {
          findMany: jest.fn().mockImplementation(({ where }: any) =>
            Promise.resolve([
              {
                role: 'teacher',
                organization_id: 'school-1',
                user_id: where.user_id,
              },
              {
                role: 'principal',
                organization_id: 'school-1',
                user_id: where.user_id,
              },
            ]),
          ),
        },
      },
      'school-1',
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('isPrivilegedGrader', () => {
    it('is true for a privileged role and false for a plain teacher', () => {
      expect(isPrivilegedGrader(['principal'])).toBe(true);
      expect(isPrivilegedGrader(['teacher'])).toBe(false);
      expect(isPrivilegedGrader(undefined)).toBe(false);
    });
  });

  describe('assertStudentEnrolledInAssignmentClass', () => {
    it('accepts a legacy "active" enrollment row via ENROLLED_STATUSES (not only "enrolled")', async () => {
      // Row still holds the legacy 'active' status — the query must match it.
      prisma.student_enrollments.findFirst.mockResolvedValue({ id: 'e1' });

      await expect(
        assertStudentEnrolledInAssignmentClass(prisma, {
          tenantId: 't1',
          studentId: 's1',
          classId: 'c1',
        }),
      ).resolves.toBeUndefined();

      // Prove the where clause matches BOTH 'active' and 'enrolled'.
      expect(prisma.student_enrollments.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't1',
            student_id: 's1',
            status: { in: ENROLLED_STATUSES },
            deleted_at: null,
            class_sections: { class_id: 'c1' },
          }),
        }),
      );
      expect(ENROLLED_STATUSES).toContain('active');
      expect(ENROLLED_STATUSES).toContain('enrolled');
    });

    it('403s when the student has no matching enrollment row', async () => {
      prisma.student_enrollments.findFirst.mockResolvedValue(null);
      await expect(
        assertStudentEnrolledInAssignmentClass(prisma, {
          tenantId: 't1',
          studentId: 's1',
          classId: 'c1',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('403s when the assignment is not bound to a class', async () => {
      await expect(
        assertStudentEnrolledInAssignmentClass(prisma, {
          tenantId: 't1',
          studentId: 's1',
          classId: null,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('assertCanGradeAssignment', () => {
    it('lets a privileged grader through without a DB lookup', async () => {
      await expect(
        assertCanGradeAssignment(prisma, {
          tenantId: 't1',
          assignment: { created_by: 'x', class_id: 'c1', subject_id: 'sub1' },
          userId: 'u1',
          roles: ['principal'],
        }),
      ).resolves.toBeUndefined();
      expect(prisma.class_subjects.findFirst).not.toHaveBeenCalled();
    });

    it('lets the assignment owner through', async () => {
      await expect(
        assertCanGradeAssignment(prisma, {
          tenantId: 't1',
          assignment: { created_by: 'u1', class_id: 'c1', subject_id: 'sub1' },
          userId: 'u1',
          roles: ['teacher'],
        }),
      ).resolves.toBeUndefined();
    });

    it('403s a teacher who neither owns nor teaches the assignment', async () => {
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      await expect(
        assertCanGradeAssignment(prisma, {
          tenantId: 't1',
          assignment: {
            created_by: 'other',
            class_id: 'c1',
            subject_id: 'sub1',
          },
          userId: 'u1',
          roles: ['teacher'],
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('assertSubmissionGradable', () => {
    it('404s when the submission is not in the tenant', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);
      await expect(
        assertSubmissionGradable(prisma, {
          submissionId: 'sub1',
          tenantId: 't1',
          userId: 'u1',
          roles: ['teacher'],
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
