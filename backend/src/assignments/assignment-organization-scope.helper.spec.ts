import { ForbiddenException } from '@nestjs/common';
import {
  ASSIGNMENT_READ_CAPABILITY_ROLES,
  assignmentListScopeWhere,
  resolveScopedAssignmentTarget,
} from './assignment-organization-scope.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

function enrolment(tenantId: string, userId: string) {
  return {
    classes: {
      is: {
        class_sections: {
          some: {
            tenant_id: tenantId,
            student_enrollments: {
              some: {
                tenant_id: tenantId,
                status: { in: ENROLLED_STATUSES },
                deleted_at: null,
                students: {
                  is: {
                    profile_id: userId,
                    tenant_id: tenantId,
                    deleted_at: null,
                  },
                },
              },
            },
          },
        },
      },
    },
  };
}

describe('assignment organization scope', () => {
  it('keeps staff and student visibility paired to each authorizing school row', async () => {
    const prisma = {
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          { role: 'admin', organization_id: 'school-a' },
          { role: 'student', organization_id: 'school-b' },
        ]),
      },
    } as any;

    await expect(
      assignmentListScopeWhere(prisma, 'tenant-1', 'user-1', [
        'admin',
        'student',
      ]),
    ).resolves.toEqual({
      OR: [
        { classes: { is: { organization_id: 'school-a' } } },
        {
          classes: { is: { organization_id: 'school-b' } },
          is_published: true,
          AND: [enrolment('tenant-1', 'user-1')],
        },
      ],
    });
  });

  it('class-scopes a student with a NULL organization row to their enrolments', async () => {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'student', organization_id: null }]),
      },
    } as any;

    await expect(
      assignmentListScopeWhere(prisma, 'tenant-1', 'user-1', ['student']),
    ).resolves.toEqual({
      OR: [{ is_published: true, AND: [enrolment('tenant-1', 'user-1')] }],
    });
  });

  it('binds a teacher list branch to ownership or a canonical teaching pair', async () => {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'teacher', organization_id: 'school-a' },
          ]),
      },
      class_subjects: {
        findMany: jest.fn().mockResolvedValue([
          {
            subject_id: 'science',
            class_sections: { class_id: 'class-a' },
          },
        ]),
      },
    } as any;

    await expect(
      assignmentListScopeWhere(prisma, 'tenant-1', 'teacher-1', ['teacher']),
    ).resolves.toEqual({
      OR: [
        {
          classes: { is: { organization_id: 'school-a' } },
          OR: [
            { created_by: 'teacher-1' },
            { class_id: 'class-a', subject_id: 'science' },
          ],
        },
      ],
    });
  });

  it('denies ADMIN@school-A on a school-B assignment target', async () => {
    const prisma = {
      lms_assignments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'assignment-b',
          class_id: 'class-b',
          subject_id: 'subject-b',
          created_by: 'teacher-b',
          max_score: 100,
          classes: { organization_id: 'school-b' },
        }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: 'school-a' }]),
      },
    } as any;

    await expect(
      resolveScopedAssignmentTarget(
        prisma,
        'tenant-1',
        'assignment-b',
        'admin-1',
        ['admin'],
        ASSIGNMENT_READ_CAPABILITY_ROLES,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('preserves a classless target only for explicit tenant-wide authority', async () => {
    const assignment = {
      id: 'assignment-global',
      class_id: null,
      subject_id: 'subject-1',
      created_by: 'teacher-1',
      max_score: 100,
      classes: null,
    };
    const prisma = {
      lms_assignments: { findFirst: jest.fn().mockResolvedValue(assignment) },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
    } as any;

    const target = await resolveScopedAssignmentTarget(
      prisma,
      'tenant-1',
      assignment.id,
      'admin-1',
      ['admin'],
      ASSIGNMENT_READ_CAPABILITY_ROLES,
    );
    expect(target.effectiveRoles).toEqual(['admin']);
  });

  it('fails closed on a classless target for a school-scoped role row', async () => {
    const prisma = {
      lms_assignments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'assignment-ambiguous',
          class_id: null,
          subject_id: 'subject-1',
          created_by: 'teacher-1',
          max_score: 100,
          classes: null,
        }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: 'school-a' }]),
      },
    } as any;

    await expect(
      resolveScopedAssignmentTarget(
        prisma,
        'tenant-1',
        'assignment-ambiguous',
        'admin-1',
        ['admin'],
        ASSIGNMENT_READ_CAPABILITY_ROLES,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
