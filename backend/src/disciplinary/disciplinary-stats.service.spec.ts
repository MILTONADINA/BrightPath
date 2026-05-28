import { Test, TestingModule } from '@nestjs/testing';
import { DisciplinaryStatsService } from './disciplinary-stats.service';
import { PrismaService } from '../prisma/prisma.service';

describe('DisciplinaryStatsService', () => {
  let service: DisciplinaryStatsService;

  const mockPrismaService = {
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
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DisciplinaryStatsService,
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
    it('should return a behavior summary for a student', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([
        { id: 'i-1' },
        { id: 'i-2' },
      ]);
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([
        { id: 's-1' },
      ]);
      mockPrismaService.counseling_sessions.count.mockResolvedValue(3);
      mockPrismaService.behavior_incidents.groupBy
        .mockResolvedValueOnce([{ incident_type: 'Late', _count: 5 }])
        .mockResolvedValueOnce([{ severity: 'low', _count: 3 }]);

      const result = await service.getStudentBehaviorSummary('s-1', 'tenant-1');

      expect(result.totalIncidents).toBe(2);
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

      await service.getStudentBehaviorSummary('s-9', 'tenant-9');

      expect(
        mockPrismaService.disciplinary_sanctions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            student_id: 's-9',
            tenant_id: 'tenant-9',
            status: 'active',
          },
        }),
      );
    });
  });

  describe('getDisciplinaryStats', () => {
    it('should return disciplinary statistics', async () => {
      mockPrismaService.behavior_incidents.count.mockResolvedValue(50);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.count.mockResolvedValue(5);
      mockPrismaService.disciplinary_hearings.count.mockResolvedValue(3);
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);

      const result = await service.getDisciplinaryStats('tenant-1');

      expect(result.totalIncidents).toBe(50);
      expect(result.activeSanctions).toBe(5);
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

      const result = await service.getDisciplinaryStats('tenant-1', {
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

      await service.getDisciplinaryStats('tenant-1');

      expect(mockPrismaService.behavior_incidents.count).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
      });
    });
  });
});
