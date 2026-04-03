import { Test, TestingModule } from '@nestjs/testing';
import { StatsService } from './stats.service';
import { PrismaService } from '../prisma/prisma.service';

describe('StatsService', () => {
  let service: StatsService;

  const mockPrismaService = {
    profiles: {
      findUnique: jest.fn(),
    },
    students: {
      count: jest.fn(),
    },
    staff: {
      count: jest.fn(),
    },
    class_sections: {
      count: jest.fn(),
    },
    invitations: {
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StatsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<StatsService>(StatsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getTenantId', () => {
    it('should return tenant_id from user profile', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });

      const result = await service.getTenantId('user-1');

      expect(result).toBe('tenant-1');
    });

    it('should return empty string if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      const result = await service.getTenantId('user-1');

      expect(result).toBe('');
    });
  });
});
