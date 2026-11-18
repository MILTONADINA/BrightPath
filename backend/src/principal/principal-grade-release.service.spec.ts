import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalGradeReleaseService } from './principal-grade-release.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PrincipalGradeReleaseService', () => {
  let service: PrincipalGradeReleaseService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    terms: { findFirst: jest.fn() },
    assessments: { findMany: jest.fn() },
    grades: { groupBy: jest.fn() },
    students: { count: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrincipalGradeReleaseService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<PrincipalGradeReleaseService>(
      PrincipalGradeReleaseService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  const withTenant = () =>
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
  const noTenant = () => mockPrisma.profiles.findUnique.mockResolvedValue(null);
  const schoolScope = {
    tenantWide: false,
    organizationIds: ['school-a', 'school-b'],
  };

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('currentTerm', () => {
    it('returns null when the caller has no tenant', async () => {
      noTenant();
      expect(await service.currentTerm('u-1', schoolScope)).toBeNull();
      expect(mockPrisma.terms.findFirst).not.toHaveBeenCalled();
    });

    it('returns the flagged current term when present', async () => {
      withTenant();
      const term = { id: 't1', name: 'Term 1' };
      mockPrisma.terms.findFirst.mockResolvedValueOnce(term);
      expect(await service.currentTerm('u-1', schoolScope)).toBe(term);
      expect(mockPrisma.terms.findFirst).toHaveBeenCalledTimes(1);
      expect(mockPrisma.terms.findFirst.mock.calls[0][0].where).toEqual({
        tenant_id: 't-1',
        is_current: true,
      });
    });

    it('falls back to the most recent term when none is flagged current', async () => {
      withTenant();
      const fallback = { id: 't2', name: 'Term 2' };
      mockPrisma.terms.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(fallback);
      expect(await service.currentTerm('u-1', schoolScope)).toBe(fallback);
      expect(mockPrisma.terms.findFirst).toHaveBeenCalledTimes(2);
      expect(mockPrisma.terms.findFirst.mock.calls[1][0]).toMatchObject({
        where: { tenant_id: 't-1' },
        orderBy: { start_date: 'desc' },
      });
    });
  });

  describe('termAssessments', () => {
    it('returns [] when the caller has no tenant', async () => {
      noTenant();
      expect(
        await service.termAssessments('u-1', 'term-1', schoolScope),
      ).toEqual([]);
      expect(mockPrisma.assessments.findMany).not.toHaveBeenCalled();
    });

    it('scopes to tenant + term and normalises a null terms relation', async () => {
      withTenant();
      mockPrisma.assessments.findMany.mockResolvedValue([
        { id: 'a1', terms: { id: 't1', name: 'T1' } },
        { id: 'a2', terms: null },
      ]);
      const res = await service.termAssessments('u-1', 'term-1', schoolScope);
      expect(res).toEqual([
        { id: 'a1', max_marks_exact: null, terms: { id: 't1', name: 'T1' } },
        { id: 'a2', max_marks_exact: null, terms: null },
      ]);
      const arg = mockPrisma.assessments.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 't-1',
        term_id: 'term-1',
        classes: {
          is: { organization_id: { in: ['school-a', 'school-b'] } },
        },
      });
      expect(arg.take).toBe(1000);
    });
  });

  describe('gradeStats', () => {
    it('returns [] when the caller has no tenant', async () => {
      noTenant();
      expect(await service.gradeStats('u-1', 'term-1', schoolScope)).toEqual(
        [],
      );
      expect(mockPrisma.grades.groupBy).not.toHaveBeenCalled();
    });

    it('maps grouped counts and filters deleted_at:null', async () => {
      withTenant();
      mockPrisma.grades.groupBy.mockResolvedValue([
        { assessment_id: 'a1', _count: { _all: 5 } },
        { assessment_id: 'a2', _count: { _all: 0 } },
      ]);
      const res = await service.gradeStats('u-1', 'term-1', schoolScope);
      expect(res).toEqual([
        { assessment_id: 'a1', entered_count: 5 },
        { assessment_id: 'a2', entered_count: 0 },
      ]);
      expect(mockPrisma.grades.groupBy.mock.calls[0][0].where).toEqual({
        tenant_id: 't-1',
        term_id: 'term-1',
        deleted_at: null,
        assessments: {
          is: {
            deleted_at: null,
            classes: {
              is: { organization_id: { in: ['school-a', 'school-b'] } },
            },
          },
        },
      });
    });
  });

  it('gradeStats excludes soft-deleted assessments for a tenant-wide actor', async () => {
    withTenant();
    mockPrisma.grades.groupBy.mockResolvedValue([]);
    await service.gradeStats('u-1', 'term-1', {
      tenantWide: true,
      organizationIds: [],
    });
    expect(mockPrisma.grades.groupBy.mock.calls[0][0].where).toEqual({
      tenant_id: 't-1',
      term_id: 'term-1',
      deleted_at: null,
      assessments: { is: { deleted_at: null } },
    });
  });

  describe('activeStudentCount', () => {
    it('returns 0 when the caller has no tenant', async () => {
      noTenant();
      expect(await service.activeStudentCount('u-1', schoolScope)).toEqual({
        count: 0,
      });
      expect(mockPrisma.students.count).not.toHaveBeenCalled();
    });

    it('counts active, non-deleted students for the tenant', async () => {
      withTenant();
      mockPrisma.students.count.mockResolvedValue(7);
      expect(await service.activeStudentCount('u-1', schoolScope)).toEqual({
        count: 7,
      });
      expect(mockPrisma.students.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 't-1',
          organization_id: { in: ['school-a', 'school-b'] },
          deleted_at: null,
          current_status: 'active',
        },
      });
    });
  });

  it('fails closed before querying when route organization scope is absent', async () => {
    await expect(service.termAssessments('u-1', 'term-1')).rejects.toThrow(
      'Grade-release organization scope required',
    );
    expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(mockPrisma.assessments.findMany).not.toHaveBeenCalled();
  });
});
