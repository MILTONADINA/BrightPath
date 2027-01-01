// Spec: features/feature-62-institution-model.md US-62.6, scenario
// "Correct tenant but another school or resource is denied" (BP-BLUEPRINT-0502-AC-001).
import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityDepartmentsService } from './university-departments.service';
import { UniversityFacultyVersionsService } from './university-faculty-versions.service';
import {
  FACULTY,
  SCHOOL_A,
  SCHOOL_B,
  TENANT,
  allowAllGrants,
  intent,
  tertiaryContext,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

/**
 * The double behaves like the database: a faculty row lives in school B and is
 * returned only when the query's organization predicate admits school B.
 */
function prismaWithFacultyInSchoolB() {
  const prisma = tertiaryPrisma();
  const admitsB = (where: { organization_id?: { in?: string[] } }) =>
    where.organization_id?.in?.includes(SCHOOL_B) ?? false;
  prisma.faculties.findFirst.mockImplementation(({ where }) =>
    Promise.resolve(
      where.id === FACULTY && where.tenant_id === TENANT && admitsB(where)
        ? { id: FACULTY, organization_id: SCHOOL_B, faculty_code: 'SCI' }
        : null,
    ),
  );
  return prisma;
}

jest.mock('../auth/role-grants/school-capability-schools.helper', () => ({
  schoolsHolding: jest.fn(() =>
    Promise.resolve([
      jest.requireActual<{ SCHOOL_A: string }>(
        './university-tertiary.spec-fixture',
      ).SCHOOL_A,
    ]),
  ),
}));

describe('US-62.6 every tertiary record is predicated by tenant, school and resource', () => {
  const schoolACaller = tertiaryContext([SCHOOL_A]);

  it('Given a record in school B and a caller authorized only for A, a query is denied', async () => {
    const prisma = prismaWithFacultyInSchoolB();
    const service = new UniversityFacultyService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.getFacultyById(schoolACaller, FACULTY),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('and a mutation of that record is denied before any write', async () => {
    const prisma = prismaWithFacultyInSchoolB();
    const service = new UniversityFacultyService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.updateFaculty(schoolACaller, FACULTY, {
        faculty_name: 'Renamed',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.deleteFaculty(schoolACaller, FACULTY),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.faculties.update).not.toHaveBeenCalled();
  });

  it('and a department of school B is denied through its faculty leaf', async () => {
    const prisma = tertiaryPrisma();
    const service = new UniversityDepartmentsService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.getDepartmentById(schoolACaller, 'dept-b'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.academic_departments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'dept-b',
          tenant_id: TENANT,
          faculties: { tenant_id: TENANT, organization_id: { in: [SCHOOL_A] } },
        },
      }),
    );
  });

  it('and a version draft of school B cannot be created even with every capability granted', async () => {
    const prisma = prismaWithFacultyInSchoolB();
    const service = new UniversityFacultyVersionsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
    );
    await expect(
      service.createDraft(schoolACaller, FACULTY, {
        intent_id: intent(1),
        faculty_name: 'Science',
        faculty_code: 'SCI',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.faculty_versions.create).not.toHaveBeenCalled();
  });

  it('the same record is reachable for a school-B caller (the predicate, not the tenant, decides)', async () => {
    const prisma = prismaWithFacultyInSchoolB();
    const service = new UniversityFacultyService(
      prisma as unknown as PrismaService,
    );
    prisma.faculties.findFirst.mockResolvedValueOnce({
      id: FACULTY,
      faculty_name: 'Science',
      faculty_code: 'SCI',
      is_active: true,
      dean_id: null,
      description: null,
      established_year: null,
      created_at: new Date(),
      updated_at: new Date(),
      staff: null,
    });
    await expect(
      service.getFacultyById(tertiaryContext([SCHOOL_B]), FACULTY),
    ).resolves.toBeDefined();
  });
});
