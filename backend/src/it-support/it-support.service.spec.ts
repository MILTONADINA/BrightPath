import { Test, TestingModule } from '@nestjs/testing';
import { ItSupportService } from './it-support.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ItSupportService', () => {
  let service: ItSupportService;

  const mockPrismaService = {
    tenant_settings: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    profiles: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ItSupportService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<ItSupportService>(ItSupportService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getStats', () => {
    it('should return IT support stats for a tenant', async () => {
      mockPrismaService.tenant_settings.findMany.mockResolvedValue([]);

      const result = await service.getStats('tenant-1');

      expect(result).toBeDefined();
      expect(mockPrismaService.tenant_settings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });
  });
});
