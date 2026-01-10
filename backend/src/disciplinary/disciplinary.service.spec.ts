import { Test, TestingModule } from '@nestjs/testing';
import { DisciplinaryService } from './disciplinary.service';
import { PrismaService } from '../prisma/prisma.service';

describe('DisciplinaryService', () => {
  let service: DisciplinaryService;

  const mockPrismaService = {
    behavior_incidents: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    discipline_actions: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    disciplinary_hearings: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    disciplinary_sanctions: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    counseling_sessions: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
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

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAllIncidents', () => {
    it('should return all behavior incidents', async () => {
      const mockIncidents = [
        { id: '1', incident_type: 'Late', severity: 'low' },
        { id: '2', incident_type: 'Disruptive', severity: 'medium' },
      ];
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue(
        mockIncidents,
      );

      const result = await service.findAllIncidents('tenant-1');

      expect(result).toHaveLength(2);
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
    });
  });
});
