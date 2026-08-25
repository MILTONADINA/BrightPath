import { ForbiddenException } from '@nestjs/common';
import {
  assertParentTargetOrganization,
  assertSchoolPrincipalAccess,
  assertStudentClassInfoAccess,
  resolveParentReadOrganizationIds,
} from './parents-access-scope.helper';

describe('parent organization and relationship access', () => {
  const prisma = {
    user_roles: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    guardians: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    student_enrollments: { findFirst: jest.fn() },
    timetable_entries: { findFirst: jest.fn() },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.students.findFirst.mockResolvedValue({
      organization_id: 'school-b',
    });
    prisma.guardians.findFirst.mockResolvedValue(null);
    prisma.staff.findFirst.mockResolvedValue(null);
    prisma.student_enrollments.findFirst.mockResolvedValue(null);
    prisma.timetable_entries.findFirst.mockResolvedValue(null);
  });

  it('keeps only organizations carried by accepted ADMIN rows', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'teacher', organization_id: 'school-b' },
      { role: 'security', organization_id: 'school-c' },
    ]);

    await expect(
      resolveParentReadOrganizationIds(
        prisma as never,
        'admin-a',
        'parent-z',
        'tenant-1',
      ),
    ).resolves.toEqual(['school-a']);
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith({
      where: { user_id: 'admin-a', tenant_id: 'tenant-1' },
      select: { role: true, organization_id: true },
      distinct: ['role', 'organization_id'],
    });
  });

  it('preserves tenant-wide ADMIN and the school_admin compatibility alias', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'school_admin', organization_id: null },
    ]);
    await expect(
      resolveParentReadOrganizationIds(
        prisma as never,
        'admin',
        'parent',
        'tenant-1',
      ),
    ).resolves.toBeUndefined();
  });

  it('does not flatten principal/owner names into the ADMIN route capability', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'owner', organization_id: null },
      { role: 'principal', organization_id: 'school-a' },
    ]);
    await expect(
      resolveParentReadOrganizationIds(
        prisma as never,
        'actor',
        'parent',
        'tenant-1',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects an unrelated teacher even when their role row covers the school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-b' },
    ]);
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-b' });
    prisma.student_enrollments.findFirst.mockResolvedValue({
      class_section_id: 'class-b',
      class_sections: { class_teacher_id: 'another-teacher' },
    });

    await expect(
      assertStudentClassInfoAccess(
        prisma as never,
        'teacher-b',
        'tenant-1',
        'student-b',
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.timetable_entries.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        class_section_id: 'class-b',
        teacher_id: 'staff-b',
      },
      select: { id: true },
    });
  });

  it('admits a teacher only after a current class relationship is proven', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-b' },
    ]);
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-b' });
    prisma.student_enrollments.findFirst.mockResolvedValue({
      class_section_id: 'class-b',
      class_sections: { class_teacher_id: 'another-teacher' },
    });
    prisma.timetable_entries.findFirst.mockResolvedValue({ id: 'slot-1' });

    await expect(
      assertStudentClassInfoAccess(
        prisma as never,
        'teacher-b',
        'tenant-1',
        'student-b',
      ),
    ).resolves.toBeUndefined();
  });

  it('does not union teacher-in-school-A with security-in-school-B', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-a' },
      { role: 'security', organization_id: 'school-b' },
    ]);

    await expect(
      assertStudentClassInfoAccess(
        prisma as never,
        'mixed-role-user',
        'tenant-1',
        'student-b',
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();

    await expect(
      assertSchoolPrincipalAccess(
        prisma as never,
        'mixed-role-user',
        'tenant-1',
        'school-b',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('preserves a real parent-child relationship and same-school leadership', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'parent', organization_id: 'school-a' },
    ]);
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });
    await expect(
      assertStudentClassInfoAccess(
        prisma as never,
        'parent-1',
        'tenant-1',
        'student-b',
      ),
    ).resolves.toBeUndefined();

    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'school-b' },
    ]);
    await expect(
      assertSchoolPrincipalAccess(
        prisma as never,
        'principal-b',
        'tenant-1',
        'school-b',
      ),
    ).resolves.toBeUndefined();
  });

  describe('assertParentTargetOrganization', () => {
    it('waves through a tenant-wide reader, who has no organization list', () => {
      // undefined means "unscoped" (self-access or tenant-wide admin); a scoped
      // reader always carries an explicit list.
      expect(() =>
        assertParentTargetOrganization(undefined, 'school-a'),
      ).not.toThrow();
      expect(() =>
        assertParentTargetOrganization(undefined, null),
      ).not.toThrow();
    });

    it('admits a target inside the reader scope', () => {
      expect(() =>
        assertParentTargetOrganization(['school-a', 'school-b'], 'school-b'),
      ).not.toThrow();
    });

    it('REFUSES a target outside the reader scope', () => {
      expect(() =>
        assertParentTargetOrganization(['school-a'], 'school-b'),
      ).toThrow(ForbiddenException);
    });

    it('REFUSES a scoped reader whose target has no organization at all', () => {
      // A null target cannot be proven to sit inside the scope, so a
      // school-scoped admin must not read it.
      expect(() => assertParentTargetOrganization(['school-a'], null)).toThrow(
        ForbiddenException,
      );
      expect(() =>
        assertParentTargetOrganization(['school-a'], undefined),
      ).toThrow(ForbiddenException);
    });
  });

  describe('assertSchoolPrincipalAccess', () => {
    it.each([
      ['no actor', '', 'tenant-1', 'school-a'],
      ['no tenant', 'user-1', '', 'school-a'],
      ['no organization', 'user-1', 'tenant-1', ''],
    ])('REFUSES when %s is supplied, without querying', async (_l, a, t, o) => {
      await expect(
        assertSchoolPrincipalAccess(prisma as never, a, t, o),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    });

    it('REFUSES a staff capability that belongs to another school', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', organization_id: 'school-a' },
      ]);
      await expect(
        assertSchoolPrincipalAccess(
          prisma as never,
          'teacher-a',
          'tenant-1',
          'school-b',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('admits a tenant-wide staff row, whose organization_id is null', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: null },
      ]);
      await expect(
        assertSchoolPrincipalAccess(
          prisma as never,
          'admin-1',
          'tenant-1',
          'school-b',
        ),
      ).resolves.toBeUndefined();
    });

    it('admits a PARENT only when a child is actually enrolled in that school', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'parent', organization_id: 'school-a' },
      ]);
      prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });
      await expect(
        assertSchoolPrincipalAccess(
          prisma as never,
          'parent-1',
          'tenant-1',
          'school-b',
        ),
      ).resolves.toBeUndefined();
      // The link must be proven through a LIVE student in that organization.
      expect(prisma.guardians.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            user_id: 'parent-1',
            tenant_id: 'tenant-1',
          }),
        }),
      );
    });

    it('REFUSES a parent with no child in that school', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'parent', organization_id: null },
      ]);
      prisma.guardians.findFirst.mockResolvedValue(null);
      await expect(
        assertSchoolPrincipalAccess(
          prisma as never,
          'parent-1',
          'tenant-1',
          'school-b',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('REFUSES a role that is neither staff nor parent', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'security', organization_id: 'school-b' },
      ]);
      await expect(
        assertSchoolPrincipalAccess(
          prisma as never,
          'guard-1',
          'tenant-1',
          'school-b',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
