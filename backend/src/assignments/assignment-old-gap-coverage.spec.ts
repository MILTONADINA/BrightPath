import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import * as hodGuard from '../grades/hod-department-guard';
import {
  ASSIGNMENT_READ_CAPABILITY_ROLES,
  assignmentListScopeWhere,
  resolveAssignmentEffectiveRoles,
  resolveScopedAssignmentTarget,
} from './assignment-organization-scope.helper';
import { findDuplicateAssignment } from './assignment-tenant-guard';
import { AssignmentListQueryDto } from './dto/assignment-list-query.dto';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

describe('assignment scope old-gap contracts', () => {
  afterEach(() => jest.restoreAllMocks());

  it('rejects missing caller identity before every scoped read', async () => {
    await expect(
      assignmentListScopeWhere({} as never, 'tenant-a', '', []),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      resolveAssignmentEffectiveRoles(
        {} as never,
        'tenant-a',
        null,
        '',
        [],
        ASSIGNMENT_READ_CAPABILITY_ROLES,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      resolveScopedAssignmentTarget(
        {} as never,
        'tenant-a',
        'assignment-a',
        '',
        [],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('fails closed when a teacher scope exceeds its explicit materialization bound', async () => {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'teacher', organization_id: 'school-a' },
          ]),
      },
      class_subjects: {
        findMany: jest.fn().mockResolvedValue(
          Array.from({ length: 1_001 }, (_, index) => ({
            subject_id: `subject-${index}`,
            class_sections: { class_id: `class-${index}` },
          })),
        ),
      },
    };
    staffedAt(prisma, 'school-a');

    await expect(
      assignmentListScopeWhere(prisma as never, 'tenant-a', 'teacher-a', [
        'teacher',
      ]),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('keeps only the subjects actually owned by a school-scoped HOD', async () => {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'hod', organization_id: 'school-a' }]),
      },
      lms_assignments: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { subject_id: 'subject-owned' },
            { subject_id: 'subject-foreign' },
          ]),
      },
    };
    staffedAt(prisma, 'school-a');
    jest
      .spyOn(hodGuard, 'assertHodOwnsSubject')
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new ForbiddenException('foreign subject'));

    await expect(
      assignmentListScopeWhere(prisma as never, 'tenant-a', 'hod-a', ['hod']),
    ).resolves.toEqual({
      OR: [
        {
          classes: { is: { organization_id: 'school-a' } },
          subject_id: 'subject-owned',
        },
      ],
    });
    expect(prisma.lms_assignments.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-a',
        classes: { is: { organization_id: 'school-a' } },
      },
      distinct: ['subject_id'],
      take: 1_001,
      select: { subject_id: true },
    });
  });

  it('does not swallow an unexpected HOD relationship dependency failure', async () => {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'hod', organization_id: 'school-a' }]),
      },
      lms_assignments: {
        findMany: jest.fn().mockResolvedValue([{ subject_id: 'subject-a' }]),
      },
    };
    staffedAt(prisma, 'school-a');
    jest
      .spyOn(hodGuard, 'assertHodOwnsSubject')
      .mockRejectedValue(new Error('relationship store unavailable'));

    await expect(
      assignmentListScopeWhere(prisma as never, 'tenant-a', 'hod-a', ['hod']),
    ).rejects.toThrow('relationship store unavailable');
  });

  it('rejects a class whose tenant organization cannot be resolved', async () => {
    const prisma = {
      classes: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    staffedAt(prisma, 'school-a');

    await expect(
      resolveAssignmentEffectiveRoles(
        prisma as never,
        'tenant-a',
        'class-a',
        'teacher-a',
        ['teacher'],
        ASSIGNMENT_READ_CAPABILITY_ROLES,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a target whose legacy class relation cannot be recovered', async () => {
    const prisma = {
      lms_assignments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'assignment-a',
          class_id: 'class-a',
          subject_id: 'subject-a',
          created_by: 'teacher-a',
          max_score: null,
          classes: null,
        }),
      },
      classes: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    staffedAt(prisma, 'school-a');

    await expect(
      resolveScopedAssignmentTarget(
        prisma as never,
        'tenant-a',
        'assignment-a',
        'teacher-a',
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('queries duplicate assignments with the complete nullable natural key', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'assignment-a' });

    await expect(
      findDuplicateAssignment({ lms_assignments: { findFirst } } as never, {
        tenantId: 'tenant-a',
        title: 'Worksheet',
      }),
    ).resolves.toEqual({ id: 'assignment-a' });
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-a',
        title: 'Worksheet',
        course_id: null,
        class_id: null,
        term_id: null,
        assignment_type: null,
        due_date: null,
      },
      select: { id: true },
    });
  });

  it('transforms and validates the assignment list page limit', () => {
    const dto = plainToInstance(AssignmentListQueryDto, { limit: '25' });
    const invalid = plainToInstance(AssignmentListQueryDto, { limit: '101' });

    expect(dto.limit).toBe(25);
    expect(validateSync(dto)).toHaveLength(0);
    expect(
      validateSync(invalid).some(({ property }) => property === 'limit'),
    ).toBe(true);
  });
});
