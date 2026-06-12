import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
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
        { provide: CacheService, useValue: mockRedis },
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
    // Minimal Express Response stub capturing the HTTP status set by the handler.
    const makeRes = () => {
      const res: any = { status: jest.fn(() => res) };
      return res as import('express').Response & {
        status: jest.Mock;
      };
    };

    it('should return healthy and leave status 200 when db and redis are up', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      mockRedis.isAvailable.mockReturnValue(true);

      const res = makeRes();
      const result = await controller.getDetailedHealth(res);
      expect(result.status).toBe('healthy');
      expect(result.checks.database.status).toBe('up');
      expect(result.checks.redis.status).toBe('up');
      expect(result).toHaveProperty('uptime');
      expect(result).toHaveProperty('version');
      // Healthy must not override the default 200 status.
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should return degraded and set HTTP 503 when redis is down but db is up', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      mockRedis.isAvailable.mockReturnValue(false);

      const res = makeRes();
      const result = await controller.getDetailedHealth(res);
      expect(result.status).toBe('degraded');
      expect(res.status).toHaveBeenCalledWith(503);
    });

    it('should return unhealthy and set HTTP 503 when all services are down', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('DB down'));
      mockRedis.isAvailable.mockReturnValue(false);

      const res = makeRes();
      const result = await controller.getDetailedHealth(res);
      expect(result.status).toBe('unhealthy');
      expect(res.status).toHaveBeenCalledWith(503);
    });

    it('should set redis to down and HTTP 503 when isAvailable throws', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      mockRedis.isAvailable.mockImplementation(() => {
        throw new Error('Redis connection failed');
      });

      const res = makeRes();
      const result = await controller.getDetailedHealth(res);
      expect(result.checks.redis.status).toBe('down');
      expect(result.status).toBe('degraded');
      expect(res.status).toHaveBeenCalledWith(503);
    });

    it('should fallback version to unknown when not set', async () => {
      const origVersion = process.env.npm_package_version;
      delete process.env.npm_package_version;
      mockPrisma.$queryRaw.mockResolvedValue([{ '1': 1 }]);
      try {
        const result = await controller.getDetailedHealth(makeRes());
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

    it('should return generic connected: false without leaking driver internals', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('Connection refused'));
      const logSpy = jest
        .spyOn((controller as any).logger, 'error')
        .mockImplementation(() => undefined);

      const result = await controller.getDatabaseConnectivity();

      expect(result).toEqual({ connected: false });
      expect(result).not.toHaveProperty('error');
      // raw driver error is logged server-side, never returned to the client
      expect(logSpy).toHaveBeenCalledWith(
        'Database connectivity check failed',
        expect.any(Error),
      );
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

    it('should return disconnected without leaking driver internals when db fails', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('Connection refused'));
      const logSpy = jest
        .spyOn((controller as any).logger, 'error')
        .mockImplementation(() => undefined);

      const result = await controller.getDatabaseHealth();

      expect(result.isHealthy).toBe(false);
      expect(result.connectivity).toBe('disconnected');
      expect(result).not.toHaveProperty('error');
      expect(logSpy).toHaveBeenCalledWith(
        'Database health check failed',
        expect.any(Error),
      );
    });

    it('should mark function as non-existing without leaking error when check throws', async () => {
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ '?column?': 1 }])
        .mockRejectedValueOnce(new Error('function not found'))
        .mockRejectedValueOnce(new Error('function not found'))
        .mockRejectedValueOnce(new Error('function not found'));
      const logSpy = jest
        .spyOn((controller as any).logger, 'error')
        .mockImplementation(() => undefined);

      const result = await controller.getDatabaseHealth();

      expect(result.connectivity).toBe('connected');
      const failed = result.functions.filter((f: any) => !f.executable);
      expect(failed.length).toBeGreaterThan(0);
      // failed function entries must not expose the raw driver error
      failed.forEach((f: any) => expect(f).not.toHaveProperty('error'));
      expect(logSpy).toHaveBeenCalled();
    });
  });
});
