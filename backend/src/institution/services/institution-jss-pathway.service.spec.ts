import { BadRequestException, NotFoundException } from '@nestjs/common';
import { InstitutionJssPathwayService } from './institution-jss-pathway.service';
import * as helpers from '../../counseling/counseling.helpers';

jest.mock('../../counseling/counseling.helpers', () => ({
  assertStudentInTenant: jest.fn(),
  assertStudentInSchoolScope: jest.fn(),
}));
const assertStudentInTenant = helpers.assertStudentInTenant as jest.Mock;

const U = 'user-1';
const T = 'tenant-1';

describe('InstitutionJssPathwayService', () => {
  let service: InstitutionJssPathwayService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    // The caller: tenant-wide staff, so every school predicate is empty.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'principal', organization_id: null }]),
    },
    academic_years: { findFirst: jest.fn() },
    student_pathway_selections: { findFirst: jest.fn(), create: jest.fn() },
    $queryRaw: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new InstitutionJssPathwayService(prisma as never);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: T });
    prisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' }); // in-tenant
    prisma.$queryRaw.mockResolvedValue([{ id: 'pw-1-owned-active' }]);
    assertStudentInTenant.mockResolvedValue(undefined);
  });

  describe('studentPathway', () => {
    it('returns null without a tenant (no student probe)', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.studentPathway(U, 'stu-1')).toBeNull();
      expect(assertStudentInTenant).not.toHaveBeenCalled();
    });

    it('verifies the student in-tenant, then returns the latest selection', async () => {
      prisma.student_pathway_selections.findFirst.mockResolvedValue({
        id: 'sel-1',
      });
      const res = await service.studentPathway(U, 'stu-1');
      expect(assertStudentInTenant).toHaveBeenCalledWith(prisma, T, 'stu-1');
      expect(prisma.student_pathway_selections.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: T, student_id: 'stu-1' },
        orderBy: { created_at: 'desc' },
      });
      expect(res).toEqual({ id: 'sel-1' });
    });

    it('propagates a not-in-tenant rejection from the guard', async () => {
      assertStudentInTenant.mockRejectedValue(new NotFoundException('nope'));
      await expect(service.studentPathway(U, 'stu-x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(
        prisma.student_pathway_selections.findFirst,
      ).not.toHaveBeenCalled();
    });
  });

  describe('selectPathway', () => {
    const dto = {
      student_id: 'stu-1',
      pathway_id: 'pw-1',
      academic_year_id: 'ay-1',
      selected_electives: ['french'],
    };

    it('throws when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.selectPathway(U, dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.student_pathway_selections.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant academic_year_id (IDOR guard)', async () => {
      prisma.academic_years.findFirst.mockResolvedValue(null); // foreign year
      await expect(service.selectPathway(U, dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.student_pathway_selections.create).not.toHaveBeenCalled();
    });

    it('rejects a pathway ID that has no active row in the caller tenant', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await expect(service.selectPathway(U, dto)).rejects.toThrow(
        'Active pathway not found in tenant',
      );
      expect(prisma.student_pathway_selections.create).not.toHaveBeenCalled();
    });

    it('verifies the student in-tenant before writing a pending selection', async () => {
      prisma.student_pathway_selections.create.mockResolvedValue({ id: 'new' });
      await service.selectPathway(U, dto);
      expect(assertStudentInTenant).toHaveBeenCalledWith(prisma, T, 'stu-1');
      const [pathwaySql, ...pathwayValues] = prisma.$queryRaw.mock.calls[0];
      expect(Array.from(pathwaySql).join('')).toContain('subject_pathways');
      expect(Array.from(pathwaySql).join('')).toContain('is_active = TRUE');
      expect(pathwayValues).toEqual(expect.arrayContaining(['pw-1', T]));
      const data =
        prisma.student_pathway_selections.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: T,
        student_id: 'stu-1',
        pathway_id: 'pw-1',
        academic_year_id: 'ay-1',
        selected_electives: ['french'],
        status: 'pending', // always pending, never client-supplied
      });
    });

    it('coerces a supplied selection_date and defaults electives to []', async () => {
      prisma.student_pathway_selections.create.mockResolvedValue({ id: 'new' });
      await service.selectPathway(U, {
        student_id: 'stu-1',
        pathway_id: 'pw-1',
        academic_year_id: 'ay-1',
        selection_date: '2026-07-14',
      });
      const data =
        prisma.student_pathway_selections.create.mock.calls[0][0].data;
      expect(data.selection_date).toBeInstanceOf(Date);
      expect(data.selected_electives).toEqual([]);
    });
  });
});
