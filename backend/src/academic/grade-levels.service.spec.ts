import { Test, TestingModule } from '@nestjs/testing';
import { GradeLevelsService } from './grade-levels.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GradeLevelsService', () => {
  let service: GradeLevelsService;

  const mockPrismaService = {
    grade_levels: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradeLevelsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<GradeLevelsService>(GradeLevelsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return grade levels scoped by tenant_id', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      mockPrismaService.grade_levels.findMany.mockResolvedValue([
        { id: '1', name: 'Grade 1', tenant_id: 'tenant-1' },
      ]);

      const result = await service.findAll('user-1');

      expect(mockPrismaService.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        select: { tenant_id: true },
      });
      expect(result).toHaveLength(1);
    });

    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(service.findAll('user-1')).rejects.toThrow();
    });
  });
});
