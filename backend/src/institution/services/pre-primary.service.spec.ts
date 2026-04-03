import { Test, TestingModule } from '@nestjs/testing';
import { PrePrimaryService } from './pre-primary.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('PrePrimaryService', () => {
  let service: PrePrimaryService;

  const mockPrismaService = {
    activity_assessments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    developmental_milestones: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    daily_reports: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    feeding_logs: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    nap_logs: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    toilet_logs: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrePrimaryService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<PrePrimaryService>(PrePrimaryService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      await expect(service.findAll('user-1')).rejects.toThrow();
    });

    it('should return activity assessments scoped by tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      mockPrismaService.activity_assessments.findMany.mockResolvedValue([
        { id: '1', student_id: 's-1' },
      ]);

      const result = await service.findAll('user-1');

      expect(result).toHaveLength(1);
    });
  });
});
