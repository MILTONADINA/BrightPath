import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { TvetIndustryFacade } from './tvet-industry.facade';
import { TvetIndustryService } from './tvet-industry.service';
import { TvetTradesService } from './tvet-trades.service';
import { TvetStatsService } from './tvet-stats.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TvetIndustryFacade', () => {
  let facade: TvetIndustryFacade;

  const mockPrismaService = {
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
    competency_units: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    competency_assessments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    industry_attachments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    attachment_logbooks: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    trade_departments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    tvet_equipment: {
      groupBy: jest.fn(),
    },
    industry_partners: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    attachment_placements: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    tvet_placement_record_versions: {
      count: jest.fn().mockResolvedValue(0),
    },
    tvet_unit_instructor_assignments: {
      findMany: jest.fn(),
    },
    programs: {
      findMany: jest.fn(),
    },
    students: {
      count: jest.fn(),
    },
    staff: {
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    user_roles: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    mockPrismaService.$queryRaw.mockResolvedValue([{ id: 'locked-parent' }]);
    mockPrismaService.$transaction.mockImplementation(async (work) =>
      work(mockPrismaService as never),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetIndustryFacade,
        TvetIndustryService,
        TvetTradesService,
        TvetStatsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    facade = module.get<TvetIndustryFacade>(TvetIndustryFacade);
    mockPrismaService.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===== STATS =====

  describe('getTvetStats', () => {
    it('should return TVET statistics', async () => {
      mockPrismaService.competency_units.count.mockResolvedValue(50);
      mockPrismaService.competency_assessments.count
        .mockResolvedValueOnce(200)
        .mockResolvedValueOnce(150);
      mockPrismaService.industry_attachments.count
        .mockResolvedValueOnce(25)
        .mockResolvedValueOnce(10);

      const result = await facade.getTvetStats('tenant-1');

      expect(result.totalCompetencyUnits).toBe(50);
      expect(result.totalAssessments).toBe(200);
      expect(result.competentAssessments).toBe(150);
    });

    it('should compute competencyRate correctly', async () => {
      mockPrismaService.competency_units.count.mockResolvedValue(10);
      mockPrismaService.competency_assessments.count
        .mockResolvedValueOnce(100)
        .mockResolvedValueOnce(75);
      mockPrismaService.industry_attachments.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(3);

      const result = await facade.getTvetStats('t1');

      expect(result.competencyRate).toBe(75);
      expect(result.activeAttachments).toBe(5);
      expect(result.pendingAttachmentApprovals).toBe(3);
    });

    it('should return 0 competencyRate when no assessments', async () => {
      mockPrismaService.competency_units.count.mockResolvedValue(10);
      mockPrismaService.competency_assessments.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
      mockPrismaService.industry_attachments.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);

      const result = await facade.getTvetStats('t1');

      expect(result.competencyRate).toBe(0);
    });
  });

  describe('getPrincipalStats', () => {
    it('should return principal dashboard stats', async () => {
      mockPrismaService.students.count.mockResolvedValue(200);
      mockPrismaService.staff.count.mockResolvedValue(30);
      mockPrismaService.competency_units.count.mockResolvedValue(50);
      mockPrismaService.industry_attachments.count.mockResolvedValue(15);
      mockPrismaService.trade_departments.count.mockResolvedValue(7);
      mockPrismaService.industry_partners.count.mockResolvedValue(4);

      const result = await facade.getPrincipalStats('t1');

      expect(result.students).toBe(200);
      expect(result.instructors).toBe(30);
      expect(result.competencyUnits).toBe(50);
      expect(result.activeAttachments).toBe(15);
      expect(result.trades).toBe(7);
      expect(result.partners).toBe(4);
      expect(mockPrismaService.trade_departments.count).toHaveBeenCalledWith({
        where: { tenant_id: 't1' },
      });
    });

    it('scopes a school principal dashboard to its authorized organization', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'principal', organization_id: 'school-a' },
      ]);
      mockPrismaService.students.count.mockResolvedValue(20);
      mockPrismaService.staff.count.mockResolvedValue(3);
      mockPrismaService.competency_units.count.mockResolvedValue(5);
      mockPrismaService.industry_attachments.count.mockResolvedValue(2);

      const result = await facade.getPrincipalStats('tenant-1', 'principal-a');

      expect(mockPrismaService.students.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          deleted_at: null,
          organization_id: { in: ['school-a'] },
        },
      });
      expect(mockPrismaService.staff.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          deleted_at: null,
          organization_id: { in: ['school-a'] },
        },
      });
      expect(mockPrismaService.competency_units.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          programs: { organization_id: { in: ['school-a'] } },
        },
      });
      expect(mockPrismaService.industry_attachments.count).toHaveBeenCalledWith(
        {
          where: {
            tenant_id: 'tenant-1',
            status: 'ongoing',
            students: { organization_id: { in: ['school-a'] } },
          },
        },
      );
      expect(result).toEqual({
        students: 20,
        instructors: 3,
        trades: 0,
        partners: 0,
        activeAttachments: 2,
        competencyUnits: 5,
      });
    });
  });

  describe('getLiaisonStats', () => {
    it('should return liaison stats with real partner counts', async () => {
      mockPrismaService.industry_attachments.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(5);
      mockPrismaService.industry_partners.count
        .mockResolvedValueOnce(12)
        .mockResolvedValueOnce(8);

      const result = await facade.getLiaisonStats('t1');

      expect(result.activePlacements).toBe(10);
      expect(result.pendingPlacements).toBe(5);
      expect(result.totalPartners).toBe(12);
      expect(result.activePartners).toBe(8);
      expect(mockPrismaService.industry_partners.count).toHaveBeenCalledWith({
        where: { tenant_id: 't1' },
      });
      expect(mockPrismaService.industry_partners.count).toHaveBeenCalledWith({
        where: { tenant_id: 't1', is_active: true },
      });
    });
  });

  describe('getHodStats', () => {
    it('should return HOD stats', async () => {
      mockPrismaService.competency_units.count.mockResolvedValue(25);
      mockPrismaService.competency_assessments.count.mockResolvedValue(100);
      mockPrismaService.staff.count.mockResolvedValue(12);
      mockPrismaService.students.count.mockResolvedValue(300);

      const result = await facade.getHodStats('t1');

      expect(result.units).toBe(25);
      expect(result.completedAssessments).toBe(100);
      expect(result.instructors).toBe(12);
      expect(result.trainees).toBe(300);
    });
  });

  describe('getWorkshopStats', () => {
    it('aggregates tvet_equipment status into the dashboard buckets', async () => {
      mockPrismaService.tvet_equipment.groupBy.mockResolvedValue([
        { status: 'operational', _count: { status: 5 } },
        { status: 'available', _count: { status: 2 } },
        { status: 'in_use', _count: { status: 3 } },
        { status: 'maintenance', _count: { status: 1 } },
        { status: 'under_maintenance', _count: { status: 1 } },
        { status: 'needs_repair', _count: { status: 2 } },
        { status: 'broken', _count: { status: 1 } },
      ]);

      const result = await facade.getWorkshopStats('t1');

      expect(result).toEqual({
        total: 15,
        available: 7,
        inUse: 3,
        maintenance: 2,
        needsRepair: 3,
      });
      expect(mockPrismaService.tvet_equipment.groupBy).toHaveBeenCalledWith({
        by: ['status'],
        where: { tenant_id: 't1' },
        _count: { status: true },
      });
    });

    it('returns zero buckets when the tenant has no equipment', async () => {
      mockPrismaService.tvet_equipment.groupBy.mockResolvedValue([]);

      const result = await facade.getWorkshopStats('t1');

      expect(result).toEqual({
        total: 0,
        available: 0,
        inUse: 0,
        maintenance: 0,
        needsRepair: 0,
      });
    });
  });

  // ===== REPORTING =====

  describe('getInstructorAssignedUnits', () => {
    it('resolves staff.id and returns directly assigned active units', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-99' });
      mockPrismaService.tvet_unit_instructor_assignments.findMany.mockResolvedValue(
        [{ competency_unit_id: 'cu1' }, { competency_unit_id: 'cu2' }],
      );
      mockPrismaService.competency_units.findMany.mockResolvedValue([
        { id: 'cu1', unit_title: 'Unit 1' },
        { id: 'cu2', unit_title: 'Unit 2' },
      ]);

      const result = await facade.getInstructorAssignedUnits('t1', 'user-1');

      // staff row is resolved from the auth user id...
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: { user_id: 'user-1', tenant_id: 't1', deleted_at: null },
        select: { id: true },
      });
      // ...and active assignments are filtered by staff.id, never user id.
      expect(
        mockPrismaService.tvet_unit_instructor_assignments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 't1',
            instructor_id: 'staff-99',
            is_active: true,
            competency_units: { tenant_id: 't1' },
          },
        }),
      );
      expect(mockPrismaService.competency_units.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', id: { in: ['cu1', 'cu2'] } },
        }),
      );
      expect(result).toHaveLength(2);
    });

    it('should return empty array when instructor has no assignments', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-99' });
      mockPrismaService.tvet_unit_instructor_assignments.findMany.mockResolvedValue(
        [],
      );

      const result = await facade.getInstructorAssignedUnits('t1', 'user-1');

      expect(result).toEqual([]);
    });

    it('returns empty and skips queries when caller has no staff row', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      const result = await facade.getInstructorAssignedUnits('t1', 'user-1');

      expect(result).toEqual([]);
      expect(
        mockPrismaService.tvet_unit_instructor_assignments.findMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('getPendingAssessmentsCount', () => {
    it('should return count of pending assessments for assessor', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-99' });
      mockPrismaService.competency_assessments.count.mockResolvedValue(5);

      const result = await facade.getPendingAssessmentsCount('t1', 'user-1');

      expect(
        mockPrismaService.competency_assessments.count,
      ).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          assessor_id: 'staff-99',
          overall_result: 'not_yet_competent',
        },
      });
      expect(result).toBe(5);
    });

    it('returns 0 without counting when caller has no staff row', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      const result = await facade.getPendingAssessmentsCount('t1', 'user-1');

      expect(result).toBe(0);
      expect(
        mockPrismaService.competency_assessments.count,
      ).not.toHaveBeenCalled();
    });
  });

  describe('getInstructorTraineeCount', () => {
    it('should return assigned-program unique student count', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-99' });
      mockPrismaService.$queryRaw.mockResolvedValue([{ count: 3 }]);

      const result = await facade.getInstructorTraineeCount('t1', 'user-1');

      expect(mockPrismaService.$queryRaw).toHaveBeenCalledTimes(1);
      expect(result).toBe(3);
    });

    it('returns 0 without grouping when caller has no staff row', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      const result = await facade.getInstructorTraineeCount('t1', 'user-1');

      expect(result).toBe(0);
      expect(mockPrismaService.$queryRaw).not.toHaveBeenCalled();
    });
  });

  describe('getPendingLogbooksCount', () => {
    it('should return count of logbooks without supervisor comments', async () => {
      mockPrismaService.attachment_logbooks.count.mockResolvedValue(7);

      const result = await facade.getPendingLogbooksCount('t1');

      expect(result).toBe(7);
    });

    it('scopes an instructor-only count through active unit assignments', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-99' });
      mockPrismaService.$queryRaw.mockResolvedValue([{ count: 5 }]);

      const result = await facade.getPendingLogbooksCount('t1', 'user-1');

      expect(result).toBe(5);
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: { user_id: 'user-1', tenant_id: 't1', deleted_at: null },
        select: { id: true },
      });
      expect(mockPrismaService.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('returns zero scoped logbooks when the caller has no tenant staff row', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        facade.getPendingLogbooksCount('t1', 'user-missing'),
      ).resolves.toBe(0);
      expect(mockPrismaService.$queryRaw).not.toHaveBeenCalled();
    });
  });

  describe('getCompetencyPassRates', () => {
    it('calculates per-unit pass rates from full-set grouped counts (no take cap)', async () => {
      mockPrismaService.competency_assessments.groupBy.mockResolvedValue([
        { unit_id: 'cu1', overall_result: 'competent', _count: 2 },
        { unit_id: 'cu1', overall_result: 'not_yet_competent', _count: 1 },
        { unit_id: 'cu2', overall_result: 'not_yet_competent', _count: 1 },
      ]);

      const result = await facade.getCompetencyPassRates('t1');

      // Per-unit return shape preserved: { total, passed } keyed by unit_id.
      expect(result['cu1']).toEqual({ total: 3, passed: 2 });
      expect(result['cu2']).toEqual({ total: 1, passed: 0 });

      // Aggregated DB-side over the FULL set — grouped, never a capped page.
      const call =
        mockPrismaService.competency_assessments.groupBy.mock.calls[0][0];
      expect(call).toEqual(
        expect.objectContaining({
          by: ['unit_id', 'overall_result'],
          where: { tenant_id: 't1' },
          _count: true,
        }),
      );
      expect(call).not.toHaveProperty('take');
      expect(
        mockPrismaService.competency_assessments.findMany,
      ).not.toHaveBeenCalled();
    });
  });

  // ===== PLACEMENTS =====

  describe('getPlacements', () => {
    // No school has a published placement record (feature 92 FR-019).
    beforeEach(() => {
      mockPrismaService.$queryRaw.mockResolvedValue([]);
    });

    it('should return tenant placements with student & partner relations', async () => {
      const rows = [
        {
          id: 'pl1',
          status: 'active',
          start_date: new Date(),
          end_date: new Date(),
          created_at: new Date(),
          students: { id: 's1', first_name: 'Ada', last_name: 'Obi' },
          industry_partners: { id: 'p1', company_name: 'Acme' },
        },
      ];
      mockPrismaService.attachment_placements.findMany.mockResolvedValue(rows);

      const result = await facade.getPlacements('t1');

      expect(result.data).not.toHaveLength(0);
      expect(result.data).toEqual(rows);
      expect(result.meta.hasMore).toBe(false);
      expect(
        mockPrismaService.attachment_placements.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't1' } }),
      );
    });

    it('should apply the status filter when provided', async () => {
      mockPrismaService.attachment_placements.findMany.mockResolvedValue([]);

      await facade.getPlacements('t1', 'pending');

      expect(
        mockPrismaService.attachment_placements.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', status: 'pending' },
        }),
      );
    });
  });

  // ===== INSTRUCTOR WORKLOAD =====

  describe('getInstructorWorkload', () => {
    it('aggregates units & hours per instructor from a DB-side grouped query', async () => {
      // Grouped rows come straight from the DB (COUNT/SUM), never a capped page.
      mockPrismaService.$queryRaw.mockResolvedValue([
        { instructor_id: 'i1', units: 2, hours: 50 },
        { instructor_id: 'i2', units: 1, hours: 30 },
      ]);

      const result = await facade.getInstructorWorkload('t1');

      // Return shape preserved: Record<instructorId, {units, hours}>.
      expect(result).toEqual({
        i1: { units: 2, hours: 50 },
        i2: { units: 1, hours: 30 },
      });
      // Aggregated via raw SQL — the old capped findMany paths are gone.
      expect(
        mockPrismaService.tvet_unit_instructor_assignments.findMany,
      ).not.toHaveBeenCalled();
      expect(
        mockPrismaService.competency_units.findMany,
      ).not.toHaveBeenCalled();
    });

    it('should return an empty record when there are no assignments', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      const result = await facade.getInstructorWorkload('t1');

      expect(result).toEqual({});
    });

    it('reflects the FULL population with no row cap (>1000 assignments) and coerces bigint', async () => {
      // A single instructor with 1500 active assignments — the old take:1000
      // page would have truncated units at ~1000. DB COUNT/SUM return bigint.
      mockPrismaService.$queryRaw.mockResolvedValue([
        { instructor_id: 'i1', units: 1500n, hours: 45000n },
      ]);

      const result = await facade.getInstructorWorkload('t1');

      // Full value passed through, bigint coerced to number.
      expect(result).toEqual({ i1: { units: 1500, hours: 45000 } });
      expect(typeof result.i1.units).toBe('number');
      expect(typeof result.i1.hours).toBe('number');

      // Locking assertion: aggregation is a single grouped raw query with no
      // LIMIT/row cap driving the reported figure.
      expect(mockPrismaService.$queryRaw).toHaveBeenCalledTimes(1);
      const sqlParts = mockPrismaService.$queryRaw.mock.calls[0][0];
      const fragments = (sqlParts as { strings?: string[] }).strings;
      const sql = (
        fragments ?? (Array.isArray(sqlParts) ? sqlParts : [String(sqlParts)])
      )
        .join(' ')
        .toLowerCase();
      expect(sql).toContain('group by');
      expect(sql).toContain('count(u.id)');
      expect(sql).toContain('inner join competency_units');
      expect(sql).not.toContain('left join competency_units');
      expect(sql).not.toContain('limit');
    });
  });

  // ===== TRADE DEPARTMENTS CRUD =====

  describe('getTrades', () => {
    it('should return all active trades', async () => {
      const mockTrades = [
        { id: '1', name: 'Electrical Installation', code: 'EI' },
        { id: '2', name: 'Plumbing', code: 'PL' },
      ];
      mockPrismaService.trade_departments.findMany.mockResolvedValue(
        mockTrades,
      );

      const result = await facade.getTrades('tenant-1');

      expect(result.data).not.toHaveLength(0);
      expect(result.data).toHaveLength(2);
      expect(result.meta.hasMore).toBe(false);
    });
  });

  describe('getTradeById', () => {
    it('should return a trade when found', async () => {
      mockPrismaService.trade_departments.findFirst.mockResolvedValue({
        id: 't1',
        name: 'Electrical',
        code: 'EI',
        trade_category: 'Technical',
        is_active: true,
        description: 'Desc',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await facade.getTradeById('t1', 'tenant-1');

      expect(result.id).toBe('t1');
      expect(result.name).toBe('Electrical');
    });

    it('should throw NotFoundException when not found', async () => {
      mockPrismaService.trade_departments.findFirst.mockResolvedValue(null);

      await expect(facade.getTradeById('nonexistent', 't1')).rejects.toThrow(
        'Trade with ID nonexistent not found',
      );
    });
  });

  describe('createTrade', () => {
    it('should create a trade', async () => {
      mockPrismaService.trade_departments.findFirst.mockResolvedValue(null); // no duplicate
      mockPrismaService.trade_departments.create.mockResolvedValue({
        id: 'td1',
        name: 'Plumbing',
        code: 'PL',
        trade_category: 'Technical',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await facade.createTrade('t1', {
        name: 'Plumbing',
        code: 'pl',
      });

      expect(result.code).toBe('PL');
    });

    it('should throw BadRequestException on duplicate code', async () => {
      mockPrismaService.trade_departments.findFirst.mockResolvedValue({
        id: 'existing',
      });

      await expect(
        facade.createTrade('t1', { name: 'Plumbing', code: 'PL' }),
      ).rejects.toThrow('Trade with code PL already exists');
    });

    it('should handle missing trade_category and description', async () => {
      mockPrismaService.trade_departments.findFirst.mockResolvedValue(null);
      mockPrismaService.trade_departments.create.mockResolvedValue({
        id: 'td2',
        name: 'Plumbing',
        code: 'PLB',
        trade_category: null,
        is_active: true,
        description: null,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await facade.createTrade('t1', {
        name: 'Plumbing',
        code: 'plb',
      });

      expect(result.trade_category).toBeNull();
    });
  });

  describe('updateTrade', () => {
    it('should update an existing trade', async () => {
      mockPrismaService.trade_departments.findFirst
        .mockResolvedValueOnce({ id: 'td1', code: 'EI' }) // existing
        .mockResolvedValueOnce(null); // no duplicate
      mockPrismaService.trade_departments.update.mockResolvedValue({
        id: 'td1',
        name: 'Updated',
        code: 'EI2',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await facade.updateTrade('td1', 't1', {
        name: 'Updated',
        code: 'EI2',
      });

      expect(result.name).toBe('Updated');
      // INV-TENANCY-001: the write carries the tenant it was proven in.
      expect(mockPrismaService.trade_departments.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'td1', tenant_id: 't1' } }),
      );
    });

    it('should throw NotFoundException when trade not found', async () => {
      mockPrismaService.trade_departments.findFirst.mockResolvedValue(null);

      await expect(
        facade.updateTrade('nonexistent', 't1', { name: 'X' }),
      ).rejects.toThrow('Trade with ID nonexistent not found');
    });

    it('should throw BadRequestException on duplicate code during update', async () => {
      mockPrismaService.trade_departments.findFirst
        .mockResolvedValueOnce({ id: 'td1', code: 'EI' })
        .mockResolvedValueOnce({ id: 'td2', code: 'PL' }); // duplicate found

      await expect(
        facade.updateTrade('td1', 't1', { code: 'PL' }),
      ).rejects.toThrow('Trade with code PL already exists');
    });

    it('should skip dup check when code is unchanged', async () => {
      mockPrismaService.trade_departments.findFirst.mockResolvedValue({
        id: 'td1',
        code: 'WLD',
      });
      mockPrismaService.trade_departments.update.mockResolvedValue({
        id: 'td1',
        name: 'Welding',
        code: 'WLD',
        trade_category: null,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      });

      await facade.updateTrade('td1', 't1', { code: 'WLD' });

      // findFirst called once for existence, not again for dup
      expect(
        mockPrismaService.trade_departments.findFirst,
      ).toHaveBeenCalledTimes(1);
    });

    it('should handle all optional update fields as undefined', async () => {
      mockPrismaService.trade_departments.findFirst.mockResolvedValue({
        id: 'td1',
        code: 'WLD',
      });
      mockPrismaService.trade_departments.update.mockResolvedValue({
        id: 'td1',
        name: 'Welding',
        code: 'WLD',
        trade_category: null,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      });

      await facade.updateTrade('td1', 't1', {
        trade_category: '',
        description: '',
      });

      expect(mockPrismaService.trade_departments.update).toHaveBeenCalled();
    });

    it('should exclude is_active when undefined', async () => {
      mockPrismaService.trade_departments.findFirst.mockResolvedValue({
        id: 'td1',
        code: 'UPD',
      });
      mockPrismaService.trade_departments.update.mockResolvedValue({
        id: 'td1',
        name: 'Updated',
        code: 'UPD',
        trade_category: null,
        description: null,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      });

      await facade.updateTrade('td1', 't1', { name: 'Updated' });

      expect(mockPrismaService.trade_departments.update).toHaveBeenCalled();
    });

    it('should include is_active when explicitly set to false', async () => {
      mockPrismaService.trade_departments.findFirst.mockResolvedValue({
        id: 'td1',
        code: 'UPD',
      });
      mockPrismaService.trade_departments.update.mockResolvedValue({
        id: 'td1',
        name: 'Updated',
        code: 'UPD',
        trade_category: null,
        description: null,
        is_active: false,
        created_at: new Date(),
        updated_at: new Date(),
      });

      await facade.updateTrade('td1', 't1', {
        name: 'Updated',
        is_active: false,
      });

      expect(mockPrismaService.trade_departments.update).toHaveBeenCalled();
    });
  });

  describe('deleteTrade', () => {
    it('should delete a trade with no placements', async () => {
      mockPrismaService.attachment_placements.count.mockResolvedValue(0);
      mockPrismaService.trade_departments.deleteMany.mockResolvedValue({
        count: 1,
      });

      const result = await facade.deleteTrade('td1', 't1');

      expect(result).toEqual({
        success: true,
        message: 'Trade deleted successfully',
      });
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.$queryRaw).toHaveBeenCalledTimes(1);
      expect(
        mockPrismaService.attachment_placements.count,
      ).toHaveBeenCalledWith({
        where: { trade_department_id: 'td1', tenant_id: 't1' },
      });
      expect(
        mockPrismaService.trade_departments.deleteMany,
      ).toHaveBeenCalledWith({ where: { id: 'td1', tenant_id: 't1' } });
    });

    it('should throw NotFoundException when trade not found', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      await expect(facade.deleteTrade('nonexistent', 't1')).rejects.toThrow(
        'Trade with ID nonexistent not found',
      );
    });

    it('should throw BadRequestException when trade has placements', async () => {
      mockPrismaService.attachment_placements.count.mockResolvedValue(3);

      await expect(facade.deleteTrade('td1', 't1')).rejects.toThrow(
        'Cannot delete trade with 3 active placements',
      );
    });
  });

  // ===== INDUSTRY PARTNERS CRUD =====

  describe('getPartners', () => {
    it('should return active partners', async () => {
      mockPrismaService.industry_partners.findMany.mockResolvedValue([
        { id: 'ip1', company_name: 'Acme Corp' },
      ]);

      const result = await facade.getPartners('t1');

      expect(result.data).not.toHaveLength(0);
      expect(result.data).toHaveLength(1);
      expect(result.meta.hasMore).toBe(false);
    });

    it('passes dashboard fields through and normalizes rating to a number', async () => {
      mockPrismaService.industry_partners.findMany.mockResolvedValue([
        {
          id: 'ip1',
          company_name: 'Acme Corp',
          current_attachments: 3,
          partnership_type: 'attachment',
          website: 'https://acme.example',
          rating: new Prisma.Decimal('4.5'),
        },
      ]);

      const { data } = await facade.getPartners('t1');
      expect(data).not.toHaveLength(0);
      const [p] = data;

      expect(p.current_attachments).toBe(3);
      expect(p.partnership_type).toBe('attachment');
      expect(p.website).toBe('https://acme.example');
      expect(p.rating).toBe(4.5);
      expect(typeof p.rating).toBe('number');
    });

    it('keeps a null rating null', async () => {
      mockPrismaService.industry_partners.findMany.mockResolvedValue([
        { id: 'ip1', company_name: 'Acme Corp', rating: null },
      ]);

      const { data } = await facade.getPartners('t1');
      expect(data).not.toHaveLength(0);
      const [p] = data;

      expect(p.rating).toBeNull();
    });
  });

  describe('getPartnerById', () => {
    it('should return a partner', async () => {
      mockPrismaService.industry_partners.findFirst.mockResolvedValue({
        id: 'ip1',
        company_name: 'Acme',
        industry_sector: 'Tech',
        contact_person: 'John',
        contact_email: 'j@a.com',
        contact_phone: '123',
        city: 'Nairobi',
        country: 'KE',
        is_active: true,
        max_attachment_slots: 5,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await facade.getPartnerById('ip1', 't1');

      expect(result.company_name).toBe('Acme');
    });

    it('should throw NotFoundException when not found', async () => {
      mockPrismaService.industry_partners.findFirst.mockResolvedValue(null);

      await expect(facade.getPartnerById('nonexistent', 't1')).rejects.toThrow(
        'Partner with ID nonexistent not found',
      );
    });
  });

  describe('createPartner', () => {
    it('should create a partner', async () => {
      mockPrismaService.industry_partners.create.mockResolvedValue({
        id: 'ip1',
        company_name: 'Acme Corp',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await facade.createPartner('t1', {
        company_name: 'Acme Corp',
      });

      expect(result.company_name).toBe('Acme Corp');
    });

    it('should handle missing optional fields', async () => {
      mockPrismaService.industry_partners.create.mockResolvedValue({
        id: 'ip2',
        company_name: 'New Corp',
        industry_sector: null,
        contact_person: null,
        contact_email: null,
        contact_phone: null,
        city: null,
        country: 'KE',
        is_active: true,
        max_attachment_slots: 5,
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await facade.createPartner('t1', {
        company_name: 'New Corp',
      });

      expect(result.max_attachment_slots).toBe(5); // default
    });
  });

  describe('updatePartner', () => {
    it('should update partner fields', async () => {
      mockPrismaService.industry_partners.findFirst.mockResolvedValue({
        id: 'ip1',
      });
      mockPrismaService.industry_partners.update.mockResolvedValue({
        id: 'ip1',
        company_name: 'Updated Corp',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await facade.updatePartner('ip1', 't1', {
        company_name: 'Updated Corp',
      });

      expect(result.company_name).toBe('Updated Corp');
    });

    it('should throw NotFoundException when not found', async () => {
      mockPrismaService.industry_partners.findFirst.mockResolvedValue(null);

      await expect(
        facade.updatePartner('nonexistent', 't1', {}),
      ).rejects.toThrow('Partner with ID nonexistent not found');
    });

    it('should spread all fields when provided', async () => {
      mockPrismaService.industry_partners.findFirst.mockResolvedValue({
        id: 'ip1',
      });
      mockPrismaService.industry_partners.update.mockResolvedValue({
        id: 'ip1',
        company_name: 'Updated Corp',
        industry_sector: 'Tech',
        contact_person: 'Jane',
        contact_email: 'jane@corp.com',
        contact_phone: '123',
        city: 'Nairobi',
        country: 'KE',
        is_active: true,
        max_attachment_slots: 10,
        created_at: new Date(),
        updated_at: new Date(),
      });

      await facade.updatePartner('ip1', 't1', {
        company_name: 'Updated Corp',
        industry_sector: 'Tech',
        contact_person: 'Jane',
        contact_email: 'jane@corp.com',
        contact_phone: '123',
        city: 'Nairobi',
        max_attachment_slots: 10,
        is_active: true,
      });

      expect(mockPrismaService.industry_partners.update).toHaveBeenCalled();
    });

    it('should handle empty string values for optional fields', async () => {
      mockPrismaService.industry_partners.findFirst.mockResolvedValue({
        id: 'ip1',
      });
      mockPrismaService.industry_partners.update.mockResolvedValue({
        id: 'ip1',
        company_name: 'Corp',
        industry_sector: null,
        contact_person: null,
        contact_email: null,
        contact_phone: null,
        city: null,
        country: 'KE',
        is_active: true,
        max_attachment_slots: 5,
        created_at: new Date(),
        updated_at: new Date(),
      });

      await facade.updatePartner('ip1', 't1', {
        industry_sector: '',
        contact_person: '',
        contact_email: '',
        contact_phone: '',
        city: '',
      });

      expect(mockPrismaService.industry_partners.update).toHaveBeenCalled();
    });
  });

  describe('deletePartner', () => {
    it('should delete a partner with no placements', async () => {
      mockPrismaService.attachment_placements.count.mockResolvedValue(0);
      mockPrismaService.industry_partners.deleteMany.mockResolvedValue({
        count: 1,
      });

      const result = await facade.deletePartner('ip1', 't1');

      expect(result).toEqual({
        success: true,
        message: 'Partner deleted successfully',
      });
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.$queryRaw).toHaveBeenCalledTimes(1);
      expect(
        mockPrismaService.attachment_placements.count,
      ).toHaveBeenCalledWith({ where: { partner_id: 'ip1', tenant_id: 't1' } });
      expect(
        mockPrismaService.industry_partners.deleteMany,
      ).toHaveBeenCalledWith({ where: { id: 'ip1', tenant_id: 't1' } });
    });

    it('should throw NotFoundException when not found', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      await expect(facade.deletePartner('nonexistent', 't1')).rejects.toThrow(
        'Partner with ID nonexistent not found',
      );
    });

    it('should throw BadRequestException when partner has placements', async () => {
      mockPrismaService.attachment_placements.count.mockResolvedValue(2);

      await expect(facade.deletePartner('ip1', 't1')).rejects.toThrow(
        'Cannot delete partner with 2 active placements',
      );
    });

    it('refuses deleting a partner that only a record version names (FR-019)', async () => {
      mockPrismaService.attachment_placements.count.mockResolvedValue(0);
      mockPrismaService.tvet_placement_record_versions.count.mockResolvedValueOnce(
        1,
      );

      await expect(facade.deletePartner('ip1', 't1')).rejects.toThrow(
        'Cannot delete partner with 1 active placements',
      );
      expect(
        mockPrismaService.tvet_placement_record_versions.count,
      ).toHaveBeenCalledWith({ where: { partner_id: 'ip1', tenant_id: 't1' } });
      expect(
        mockPrismaService.industry_partners.deleteMany,
      ).not.toHaveBeenCalled();
    });
  });
});
