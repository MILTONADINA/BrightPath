import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertStudentCourseEnrollmentScope,
  assertStudentCourseStudentScope,
} from './student-course-enrollment-scope.helper';

describe('student course enrollment scope helpers', () => {
  const make = (
    roles: Array<{ role: string; organization_id: string | null }>,
    student: unknown,
    enrollment: unknown = null,
  ) => {
    const studentFind = jest.fn().mockResolvedValue(student);
    const enrollmentFind = jest.fn().mockResolvedValue(enrollment);
    return {
      studentFind,
      enrollmentFind,
      db: {
        user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
        students: { findFirst: studentFind },
        student_course_enrollments: { findFirst: enrollmentFind },
      } as unknown as PrismaService,
    };
  };
  const teacherA = [{ role: 'teacher', organization_id: 'org-A' }];

  it('student scope looks the live student up by tenant and returns it when covered', async () => {
    const { db, studentFind } = make(teacherA, {
      id: 's1',
      organization_id: 'org-A',
    });
    await expect(
      assertStudentCourseStudentScope(db, 't1', 'u1', 's1', ['teacher']),
    ).resolves.toEqual({ id: 's1', organization_id: 'org-A' });
    expect(studentFind).toHaveBeenCalledWith({
      where: { id: 's1', tenant_id: 't1', deleted_at: null },
      select: { id: true, organization_id: true },
    });
  });

  it('student scope 404s a missing student and 403s a foreign school', async () => {
    await expect(
      assertStudentCourseStudentScope(
        make(teacherA, null).db,
        't1',
        'u1',
        's1',
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      assertStudentCourseStudentScope(
        make(teacherA, { id: 's1', organization_id: 'org-B' }).db,
        't1',
        'u1',
        's1',
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('enrollment scope resolves the school of the enrolment and enforces it', async () => {
    const row = { students: { organization_id: 'org-A' } };
    const ok = make(teacherA, null, row);
    await expect(
      assertStudentCourseEnrollmentScope(ok.db, 't1', 'u1', 'e1', ['teacher']),
    ).resolves.toBe('org-A');
    expect(ok.enrollmentFind).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'e1', tenant_id: 't1' } }),
    );
    await expect(
      assertStudentCourseEnrollmentScope(
        make(teacherA, null, { students: { organization_id: 'org-B' } }).db,
        't1',
        'u1',
        'e1',
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      assertStudentCourseEnrollmentScope(
        make(teacherA, null, null).db,
        't1',
        'u1',
        'e1',
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
