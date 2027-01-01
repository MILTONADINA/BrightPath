// Spec: features/feature-62-institution-model.md FR-015 (BP-BLUEPRINT-0502-001).
// Every tertiary read/mutation predicates tenant, school leaf, resource and
// operation; a correct tenant with another school or resource is denied.
import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  requireTertiaryLeaf,
  resolveTertiaryLeafIds,
  tenantIsSingleCoveredLeaf,
  tertiaryOrganizationWhere,
} from './university-tertiary-scope.helper';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityDepartmentsMutationsService } from './university-departments-mutations.service';
import { UniversityCoursesReadService } from './university-courses-read.service';
import {
  FACULTY,
  GROUP_ROOT,
  SCHOOL_A,
  SCHOOL_B,
  TENANT,
  tertiaryContext,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

jest.mock('../auth/role-grants/school-capability-schools.helper', () => ({
  schoolsHolding: jest.fn(() =>
    Promise.resolve([
      jest.requireActual<{ SCHOOL_A: string }>(
        './university-tertiary.spec-fixture',
      ).SCHOOL_A,
    ]),
  ),
}));

describe('FR-015 tertiary records are predicated by tenant, leaf, resource and operation', () => {
  it('expands a legacy tenant-wide row to the concrete operational leaves, never {}', async () => {
    const prisma = tertiaryPrisma();
    const where = await tertiaryOrganizationWhere(
      prisma as never,
      tertiaryContext(null),
      'faculty.read',
    );
    expect(where).toEqual({ organization_id: { in: [SCHOOL_A, SCHOOL_B] } });
  });

  it('narrows a school-A caller to school A only', async () => {
    const prisma = tertiaryPrisma();
    const ids = await resolveTertiaryLeafIds(
      prisma as never,
      tertiaryContext([SCHOOL_A]),
      'faculty.read',
    );
    expect(ids).toEqual([SCHOOL_A]);
  });

  it('never treats a group root as an operational scope', async () => {
    const prisma = tertiaryPrisma();
    const ids = await resolveTertiaryLeafIds(
      prisma as never,
      tertiaryContext([GROUP_ROOT]),
      'faculty.read',
    );
    expect(ids).toEqual([]);
    await expect(
      requireTertiaryLeaf(
        prisma as never,
        tertiaryContext([GROUP_ROOT]),
        GROUP_ROOT,
        'faculty_version.create',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('a caller with no school row reaches nothing and makes no leaf query', async () => {
    const prisma = tertiaryPrisma();
    const ids = await resolveTertiaryLeafIds(
      prisma as never,
      tertiaryContext([]),
      'faculty.read',
    );
    expect(ids).toEqual([]);
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();
  });

  it('binds a write to the exact leaf and refuses another school with 404', async () => {
    const prisma = tertiaryPrisma();
    const scope = await requireTertiaryLeaf(
      prisma as never,
      tertiaryContext([SCHOOL_A]),
      SCHOOL_A,
      'faculty.write',
    );
    expect(scope).toMatchObject({
      tenantId: TENANT,
      organizationId: SCHOOL_A,
      operation: 'faculty.write',
    });
    await expect(
      requireTertiaryLeaf(
        prisma as never,
        tertiaryContext([SCHOOL_A]),
        SCHOOL_B,
        'faculty.write',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('faculty reads carry tenant + concrete leaf + resource predicates', async () => {
    const prisma = tertiaryPrisma();
    const service = new UniversityFacultyService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.getFacultyById(tertiaryContext([SCHOOL_A]), FACULTY),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.faculties.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: FACULTY,
          tenant_id: TENANT,
          organization_id: { in: [SCHOOL_A] },
        },
      }),
    );
  });

  it('a department update repeats the tenant and source-leaf predicate on the write', async () => {
    const prisma = tertiaryPrisma();
    prisma.academic_departments.findFirst.mockResolvedValueOnce({
      id: 'd1',
      code: 'CS',
      faculties: { organization_id: SCHOOL_A },
    });
    prisma.academic_departments.update.mockResolvedValue({
      id: 'd1',
      name: 'CS',
      code: 'CS',
      description: null,
      faculty_id: FACULTY,
      chair_id: null,
      is_active: true,
      faculties: null,
      users_academic_departments_chair_idTousers: null,
      created_at: null,
      updated_at: null,
    });
    const service = new UniversityDepartmentsMutationsService(
      prisma as unknown as PrismaService,
    );
    await service.updateDepartment(tertiaryContext([SCHOOL_A]), 'd1', {
      name: 'Computing',
    });
    expect(prisma.academic_departments.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'd1',
          tenant_id: TENANT,
          faculties: { tenant_id: TENANT, organization_id: SCHOOL_A },
        },
      }),
    );
  });

  it('course offerings without a school column are denied unless the tenant is one covered leaf', async () => {
    const twoLeaves = tertiaryPrisma([SCHOOL_A, SCHOOL_B]);
    expect(
      await tenantIsSingleCoveredLeaf(
        twoLeaves as never,
        tertiaryContext([SCHOOL_A]),
        'course.read',
      ),
    ).toBe(false);
    const service = new UniversityCoursesReadService(
      twoLeaves as unknown as PrismaService,
    );
    const page = await service.listCourseOfferings(
      tertiaryContext([SCHOOL_A]),
      {},
    );
    expect(page.data).toEqual([]);
    expect(twoLeaves.course_offerings.findMany).not.toHaveBeenCalled();

    const oneLeaf = tertiaryPrisma([SCHOOL_A]);
    expect(
      await tenantIsSingleCoveredLeaf(
        oneLeaf as never,
        tertiaryContext([SCHOOL_A]),
        'course.read',
      ),
    ).toBe(true);
    expect(
      await tenantIsSingleCoveredLeaf(
        oneLeaf as never,
        tertiaryContext([SCHOOL_B]),
        'course.read',
      ),
    ).toBe(false);
  });

  it('course registrations use the concrete leaf list on both the student and the faculty path', async () => {
    const prisma = tertiaryPrisma();
    const service = new UniversityCoursesReadService(
      prisma as unknown as PrismaService,
    );
    await service.listCourseRegistrations(tertiaryContext([SCHOOL_A]), {});
    const where = prisma.course_enrollments.findMany.mock.calls[0][0].where;
    expect(where.students).toEqual({
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL_A] },
    });
    expect(
      where.course_sections.university_courses.academic_departments.faculties,
    ).toEqual({
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL_A] },
    });
  });
});
