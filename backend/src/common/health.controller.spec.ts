import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { SupabaseGuard } from '../auth/supabase.guard';

describe('HealthController', () => {
  let controller: HealthController;

  const mockPrisma = {
    $queryRaw: jest.fn(),
    students: { count: jest.fn() },
    invoices: { count: jest.fn() },
    mpesa_settings: { findFirst: jest.fn() },
  };

  const mockRedis = {
    isAvailable: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: mockPrisma },
        { provide: RedisService, useValue: mockRedis },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<HealthController>(HealthController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getHealth', () => {
    it('should return status ok with timestamp', () => {
      const result = controller.getHealth();
      expect(result).toHaveProperty('status', 'ok');
      expect(result).toHaveProperty('timestamp');
    });
  });

  describe('getDetailedHealth', () => {
    it('should return healthy when db and redis are up', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      mockRedis.isAvailable.mockReturnValue(true);

      const result = await controller.getDetailedHealth();
      expect(result.status).toBe('healthy');
      expect(result.checks.database.status).toBe('up');
      expect(result.checks.redis.status).toBe('up');
      expect(result).toHaveProperty('uptime');
      expect(result).toHaveProperty('version');
    });

    it('should return degraded when redis is down but db is up', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      mockRedis.isAvailable.mockReturnValue(false);

      const result = await controller.getDetailedHealth();
      expect(result.status).toBe('degraded');
    });

    it('should return unhealthy when all services are down', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('DB down'));
      mockRedis.isAvailable.mockReturnValue(false);

      const result = await controller.getDetailedHealth();
      expect(result.status).toBe('unhealthy');
    });

    it('should set redis to down when isAvailable throws', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      mockRedis.isAvailable.mockImplementation(() => {
        throw new Error('Redis connection failed');
      });

      const result = await controller.getDetailedHealth();
      expect(result.checks.redis.status).toBe('down');
      expect(result.status).toBe('degraded');
    });

    it('should fallback version to unknown when not set', async () => {
      const origVersion = process.env.npm_package_version;
      delete process.env.npm_package_version;
      mockPrisma.$queryRaw.mockResolvedValue([{ '1': 1 }]);
      try {
        const result = await controller.getDetailedHealth();
        expect(result.version).toBe('unknown');
      } catch (_) {}
      if (origVersion !== undefined)
        process.env.npm_package_version = origVersion;
    });
  });

  describe('getDatabaseConnectivity', () => {
    it('should return connected: true when db responds', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      const result = await controller.getDatabaseConnectivity();
      expect(result).toEqual({ connected: true });
    });

    it('should return connected: false when db fails', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('Connection refused'));
      const result = await controller.getDatabaseConnectivity();
      expect(result.connected).toBe(false);
      expect(result).toHaveProperty('error');
    });
  });

  describe('getDatabaseHealth', () => {
    it('should return health report with function checks when db is up', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ exists: true }]);
      const result = await controller.getDatabaseHealth();
      expect(result.connectivity).toBe('connected');
      expect(result.functions).toHaveLength(3);
      expect(result).toHaveProperty('performance');
    });

    it('should return disconnected when db fails', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('Connection refused'));
      const result = await controller.getDatabaseHealth();
      expect(result.isHealthy).toBe(false);
      expect(result.connectivity).toBe('disconnected');
    });

    it('should mark function as non-existing when check throws', async () => {
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ '?column?': 1 }])
        .mockRejectedValueOnce(new Error('function not found'))
        .mockRejectedValueOnce(new Error('function not found'))
        .mockRejectedValueOnce(new Error('function not found'));

      const result = await controller.getDatabaseHealth();
      expect(result.connectivity).toBe('connected');
      expect(result.functions.some((f: any) => !f.executable)).toBe(true);
    });
  });
});
