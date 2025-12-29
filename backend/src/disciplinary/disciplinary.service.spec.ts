import { Test, TestingModule } from '@nestjs/testing';
import { DisciplinaryService } from './disciplinary.service';
import { PrismaService } from '../prisma/prisma.service';

describe('DisciplinaryService', () => {
  let service: DisciplinaryService;

  const mockPrismaService = {
    disciplinaryRecord: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    disciplinaryAction: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DisciplinaryService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<DisciplinaryService>(DisciplinaryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createRecord', () => {
    it('should create a disciplinary record', async () => {
      const recordDto = {
        tenantId: 'tenant-123',
        studentId: 'student-123',
        incidentDate: new Date(),
        incidentType: 'Minor Infraction',
        description: 'Late to class',
        severity: 'low',
        reportedBy: 'teacher-123',
      };

      mockPrismaService.disciplinaryRecord.create.mockResolvedValue({
        id: '1',
        ...recordDto,
        status: 'open',
      });

      const result = await service.createRecord(recordDto);

      expect(result.status).toBe('open');
    });
  });

  describe('getStudentRecords', () => {
    it('should return all disciplinary records for a student', async () => {
      const mockRecords = [
        { id: '1', incidentType: 'Late', severity: 'low' },
        { id: '2', incidentType: 'Disruptive Behavior', severity: 'medium' },
      ];

      mockPrismaService.disciplinaryRecord.findMany.mockResolvedValue(
        mockRecords,
      );

      const result = await service.getStudentRecords('student-123');

      expect(result).toHaveLength(2);
    });
  });

  describe('addAction', () => {
    it('should add an action to a disciplinary record', async () => {
      const actionDto = {
        recordId: 'record-123',
        actionType: 'Warning',
        description: 'Verbal warning given',
        actionBy: 'principal-123',
        actionDate: new Date(),
      };

      mockPrismaService.disciplinaryAction.create.mockResolvedValue({
        id: '1',
        ...actionDto,
      });

      const result = await service.addAction(actionDto);

      expect(result.actionType).toBe('Warning');
    });
  });

  describe('resolveRecord', () => {
    it('should mark a record as resolved', async () => {
      mockPrismaService.disciplinaryRecord.update.mockResolvedValue({
        id: '1',
        status: 'resolved',
        resolvedAt: new Date(),
      });

      const result = await service.resolveRecord(
        'record-123',
        'Issue addressed with student',
      );

      expect(result.status).toBe('resolved');
    });
  });

  describe('getSeverityStats', () => {
    it('should return statistics by severity', async () => {
      const mockRecords = [
        { severity: 'low' },
        { severity: 'low' },
        { severity: 'medium' },
        { severity: 'high' },
      ];

      mockPrismaService.disciplinaryRecord.findMany.mockResolvedValue(
        mockRecords,
      );

      const stats = await service.getSeverityStats('tenant-123');

      expect(stats.low).toBe(2);
      expect(stats.medium).toBe(1);
      expect(stats.high).toBe(1);
    });
  });

  describe('getRecordsByDateRange', () => {
    it('should return records within date range', async () => {
      const mockRecords = [
        { id: '1', incidentDate: new Date('2025-01-15') },
        { id: '2', incidentDate: new Date('2025-01-20') },
      ];

      mockPrismaService.disciplinaryRecord.findMany.mockResolvedValue(
        mockRecords,
      );

      const result = await service.getRecordsByDateRange('tenant-123', {
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-01-31'),
      });

      expect(result).toHaveLength(2);
    });
  });
});
