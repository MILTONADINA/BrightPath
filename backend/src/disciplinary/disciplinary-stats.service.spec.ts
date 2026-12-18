import { Test, TestingModule } from '@nestjs/testing';
import { DisciplinaryStatsService } from './disciplinary-stats.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CounselingLegacyAccessService } from '../counseling/counseling-legacy-access.service';

/**
 * FR-020 (feature 60): every read takes the server-derived actor and predicates
 * tenant AND the school leaf (the row's student in the caller's schools). The
 * caller here holds a tenant-wide admin row, so the school part of the leaf is
 * the tenant itself; school-scoped callers are covered by
 * FR-020.legacy-school-scope.spec.
 */
const actor = (tenantId: string) => ({ tenantId, actorId: 'actor-1' });
// Feature 10 FR-007: the behaviour summary is a counseling read. Its school
// scope is the one CounselingCapabilityGuard set; a tenant-wide scope keeps the
// school part of the leaf equal to the tenant in these tests.
const ALL_SCHOOLS = { tenantWide: true, organizationIds: [] };
const studentsOf = (tenantId: string) => ({ tenant_id: tenantId });
const leafOf = (tenantId: string) => ({
  tenant_id: tenantId,
  deleted_at: null,
  students: studentsOf(tenantId),
});

describe('DisciplinaryStatsService', () => {
  let service: DisciplinaryStatsService;

  const mockPrismaService = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    behavior_incidents: {
      findMany: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    disciplinary_sanctions: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    disciplinary_hearings: {
      count: jest.fn(),
    },
    counseling_sessions: {
      count: jest.fn(),
    },
    // The caller's own counselor staff row (the assignment predicate).
    staff: {
      findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DisciplinaryStatsService,
        CounselingLegacyAccessService,
        { provide: AuditService, useValue: { log: jest.fn() } },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<DisciplinaryStatsService>(DisciplinaryStatsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getStudentBehaviorSummary', () => {
    it('counts only the sessions assigned to the caller, within the capability schools', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([]);
      mockPrismaService.counseling_sessions.count.mockResolvedValue(1);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);

      await service.getStudentBehaviorSummary('s-2', actor('tenant-2'), {
        tenantWide: false,
        organizationIds: ['school-2'],
      });

      expect(mockPrismaService.counseling_sessions.count).toHaveBeenCalledWith({
        where: {
          student_id: 's-2',
          tenant_id: 'tenant-2',
          students: {
            tenant_id: 'tenant-2',
            organization_id: { in: ['school-2'] },
          },
          counselor_id: 'staff-1',
        },
      });
    });

    it('refuses a caller with no counseling scope or no staff row before any read', async () => {
      await expect(
        service.getStudentBehaviorSummary('s-3', actor('tenant-3'), undefined),
      ).rejects.toThrow('Counseling school scope is required');
      mockPrismaService.staff.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.getStudentBehaviorSummary(
          's-3',
          actor('tenant-3'),
          ALL_SCHOOLS,
        ),
      ).rejects.toThrow('assigned to their own counselor');
      expect(
        mockPrismaService.behavior_incidents.findMany,
      ).not.toHaveBeenCalled();
      expect(
        mockPrismaService.counseling_sessions.count,
      ).not.toHaveBeenCalled();
    });

    it('should return a behavior summary for a student', async () => {
      // recentIncidents is capped at take:10 (2 rows here); totalIncidents must
      // come from the UNCAPPED count (15), not incidents.length.
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([
        { id: 'i-1' },
        { id: 'i-2' },
      ]);
      mockPrismaService.behavior_incidents.count.mockResolvedValue(15);
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([
        { id: 's-1' },
      ]);
      mockPrismaService.counseling_sessions.count.mockResolvedValue(3);
      mockPrismaService.behavior_incidents.groupBy
        .mockResolvedValueOnce([{ incident_type: 'Late', _count: 5 }])
        .mockResolvedValueOnce([{ severity: 'low', _count: 3 }]);

      const result = await service.getStudentBehaviorSummary(
        's-1',
        actor('tenant-1'),
        ALL_SCHOOLS,
      );

      expect(result.totalIncidents).toBe(15);
      expect(result.recentIncidents).toHaveLength(2);
      expect(result.activeSanctions).toHaveLength(1);
      expect(result.totalCounselingSessions).toBe(3);
      expect(result.incidentsByType).toHaveLength(1);
      expect(result.incidentsBySeverity).toHaveLength(1);
    });

    it('should scope active sanctions query by student, tenant and status', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([]);
      mockPrismaService.counseling_sessions.count.mockResolvedValue(0);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);

      await service.getStudentBehaviorSummary(
        's-9',
        actor('tenant-9'),
        ALL_SCHOOLS,
      );

      expect(
        mockPrismaService.disciplinary_sanctions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            student_id: 's-9',
            tenant_id: 'tenant-9',
            status: 'active',
            students: studentsOf('tenant-9'),
            behavior_incidents: leafOf('tenant-9'),
          },
        }),
      );
    });

    // R6-04 (locking): sanctions have no own deleted_at, so an active-sanction
    // read must filter via the required parent relation — otherwise sanctions
    // of a soft-deleted incident leak into the student summary.
    it('should exclude sanctions of soft-deleted incidents from the summary', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([]);
      mockPrismaService.counseling_sessions.count.mockResolvedValue(0);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);

      await service.getStudentBehaviorSummary(
        's-5',
        actor('tenant-5'),
        ALL_SCHOOLS,
      );

      const where =
        mockPrismaService.disciplinary_sanctions.findMany.mock.calls[0][0]
          .where;
      expect(where.behavior_incidents).toEqual(leafOf('tenant-5'));
    });

    // R6-04: behavior_incidents is soft-deleted (deleted_at). Every read in the
    // student summary — the recent-incidents findMany and both groupBy rollups —
    // must filter deleted_at: null so a soft-deleted incident never leaks.
    it('should exclude soft-deleted incidents from every behavior-summary read', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([]);
      mockPrismaService.counseling_sessions.count.mockResolvedValue(0);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);

      await service.getStudentBehaviorSummary(
        's-7',
        actor('tenant-7'),
        ALL_SCHOOLS,
      );

      expect(
        mockPrismaService.behavior_incidents.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            ...leafOf('tenant-7'),
            student_id: 's-7',
          },
        }),
      );
      const groupByCalls =
        mockPrismaService.behavior_incidents.groupBy.mock.calls;
      expect(groupByCalls).toHaveLength(2);
      for (const [arg] of groupByCalls) {
        expect(arg.where).toEqual({
          ...leafOf('tenant-7'),
          student_id: 's-7',
        });
      }
    });
  });

  describe('getDisciplinaryStats', () => {
    it('should return disciplinary statistics', async () => {
      mockPrismaService.behavior_incidents.count.mockResolvedValue(50);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.count.mockResolvedValue(5);
      mockPrismaService.disciplinary_hearings.count.mockResolvedValue(3);
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);

      const result = await service.getDisciplinaryStats(actor('tenant-1'));

      expect(result.totalIncidents).toBe(50);
      expect(result.activeSanctions).toBe(5);
      expect(result.totalSanctions).toBe(5);
      expect(result.pendingHearings).toBe(3);
    });

    it('should pass date filter when a date range is provided', async () => {
      const from = new Date('2026-01-01');
      const to = new Date('2026-03-31');
      mockPrismaService.behavior_incidents.count.mockResolvedValue(10);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.count.mockResolvedValue(2);
      mockPrismaService.disciplinary_hearings.count.mockResolvedValue(1);
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);

      const result = await service.getDisciplinaryStats(actor('tenant-1'), {
        from,
        to,
      });

      expect(result.totalIncidents).toBe(10);
      expect(mockPrismaService.behavior_incidents.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            incident_date: { gte: from, lte: to },
          }),
        }),
      );
    });

    it('should omit the date filter when no range is provided', async () => {
      mockPrismaService.behavior_incidents.count.mockResolvedValue(0);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.count.mockResolvedValue(0);
      mockPrismaService.disciplinary_hearings.count.mockResolvedValue(0);
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);

      await service.getDisciplinaryStats(actor('tenant-1'));

      // R6-04: even with no date range the soft-delete predicate is always present.
      expect(mockPrismaService.behavior_incidents.count).toHaveBeenCalledWith({
        where: leafOf('tenant-1'),
      });
    });

    // R6-04: behavior_incidents is soft-deleted. The aggregate (count, both
    // groupBy rollups) and the recent-incidents findMany must all filter
    // deleted_at: null so a soft-deleted incident never inflates the stats.
    it('should exclude soft-deleted incidents from every stats query', async () => {
      mockPrismaService.behavior_incidents.count.mockResolvedValue(0);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.count.mockResolvedValue(0);
      mockPrismaService.disciplinary_hearings.count.mockResolvedValue(0);
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);

      await service.getDisciplinaryStats(actor('tenant-3'));

      expect(
        mockPrismaService.behavior_incidents.count.mock.calls[0][0].where,
      ).toEqual(leafOf('tenant-3'));
      const groupByCalls =
        mockPrismaService.behavior_incidents.groupBy.mock.calls;
      expect(groupByCalls).toHaveLength(2);
      for (const [arg] of groupByCalls) {
        expect(arg.where).toEqual(leafOf('tenant-3'));
      }
      expect(
        mockPrismaService.behavior_incidents.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: leafOf('tenant-3'),
        }),
      );
    });

    // R6-04 (locking): the activeSanctions count and pendingHearings count query
    // child tables that lack their own deleted_at — both must filter via the
    // parent behavior_incidents relation so children of a soft-deleted incident
    // never inflate the KPI counts.
    it('should exclude children of soft-deleted incidents from KPI counts', async () => {
      mockPrismaService.behavior_incidents.count.mockResolvedValue(0);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.count.mockResolvedValue(0);
      mockPrismaService.disciplinary_hearings.count.mockResolvedValue(0);
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);

      await service.getDisciplinaryStats(actor('tenant-4'));

      expect(
        mockPrismaService.disciplinary_sanctions.count.mock.calls[0][0].where
          .behavior_incidents,
      ).toEqual(leafOf('tenant-4'));
      expect(
        mockPrismaService.disciplinary_sanctions.count.mock.calls[1][0].where,
      ).toEqual({
        tenant_id: 'tenant-4',
        students: studentsOf('tenant-4'),
        behavior_incidents: leafOf('tenant-4'),
      });
      expect(
        mockPrismaService.disciplinary_hearings.count.mock.calls[0][0].where
          .behavior_incidents,
      ).toEqual(leafOf('tenant-4'));
    });
  });

  describe('witness partition (FR-005, BP-BLUEPRINT-0738-001)', () => {
    it('never reads incident witnesses into the summary or the dashboard', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);
      mockPrismaService.behavior_incidents.count.mockResolvedValue(0);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.count.mockResolvedValue(0);
      mockPrismaService.disciplinary_hearings.count.mockResolvedValue(0);
      mockPrismaService.counseling_sessions.count.mockResolvedValue(0);

      await service.getStudentBehaviorSummary(
        's-9',
        actor('tenant-9'),
        ALL_SCHOOLS,
      );
      await service.getDisciplinaryStats(actor('tenant-9'));

      const calls = mockPrismaService.behavior_incidents.findMany.mock.calls;
      expect(calls).toHaveLength(2);
      for (const [arg] of calls) {
        expect(arg.omit).toEqual({ witnesses: true });
      }
    });
  });
});
