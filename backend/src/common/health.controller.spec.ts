import { Test, TestingModule } from '@nestjs/testing';
import {
  CRON_AUTHENTICATION_HEALTH,
  HealthController,
} from './health.controller';
import { cronAuthenticationHealth } from './cron-authentication-health.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RELEASE_AUTHORITY_PROBE_KEY } from './decorators/release-authority-probe.decorator';

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

describe('HealthController', () => {
  let controller: HealthController;

  const mockPrisma = {
    $queryRaw: jest.fn(),
    students: { count: jest.fn() },
    invoices: { count: jest.fn() },
    mpesa_settings: { findFirst: jest.fn() },
  };

  const mockCache = {
    isAvailable: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: CRON_AUTHENTICATION_HEALTH,
          useValue: cronAuthenticationHealth,
        },
        { provide: PrismaService, useValue: mockPrisma },
        { provide: CacheService, useValue: mockCache },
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

  it('exempts exactly the tenant-data-free liveness/readiness methods', () => {
    const prototype = HealthController.prototype;

    expect(
      Reflect.getMetadata(RELEASE_AUTHORITY_PROBE_KEY, prototype.getHealth),
    ).toBe(true);
    expect(
      Reflect.getMetadata(
        RELEASE_AUTHORITY_PROBE_KEY,
        prototype.getDetailedHealth,
      ),
    ).toBe(true);
    expect(
      Reflect.getMetadata(
        RELEASE_AUTHORITY_PROBE_KEY,
        prototype.getDatabaseConnectivity,
      ),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata(
        RELEASE_AUTHORITY_PROBE_KEY,
        prototype.getDatabaseHealth,
      ),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata(RELEASE_AUTHORITY_PROBE_KEY, HealthController),
    ).toBeUndefined();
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

    it('should return healthy and leave status 200 when db and cache are up', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      mockCache.isAvailable.mockReturnValue(true);

      const res = makeRes();
      const result = await controller.getDetailedHealth(res);
      expect(result.status).toBe('healthy');
      expect(result.checks.database.status).toBe('up');
      expect(result.checks.cache.status).toBe('up');
      expect(result.checks.artifact.status).toBe('up');
      expect(result.checks.releaseAuthority.status).toBe('up');
      expect(result).toHaveProperty('uptime');
      expect(result).toHaveProperty('version');
      // Healthy must not override the default 200 status.
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should return degraded and set HTTP 503 when cache is down but db is up', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      mockCache.isAvailable.mockReturnValue(false);

      const res = makeRes();
      const result = await controller.getDetailedHealth(res);
      expect(result.status).toBe('degraded');
      expect(res.status).toHaveBeenCalledWith(503);
    });

    it('should return unhealthy and set HTTP 503 when all services are down', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('DB down'));
      mockCache.isAvailable.mockReturnValue(false);

      const res = makeRes();
      const result = await controller.getDetailedHealth(res);
      expect(result.status).toBe('unhealthy');
      expect(res.status).toHaveBeenCalledWith(503);
    });

    it('should set cache to down and HTTP 503 when isAvailable throws', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      mockCache.isAvailable.mockImplementation(() => {
        throw new Error('Cache check failed');
      });

      const res = makeRes();
      const result = await controller.getDetailedHealth(res);
      expect(result.checks.cache.status).toBe('down');
      expect(result.status).toBe('degraded');
      expect(res.status).toHaveBeenCalledWith(503);
    });

    it('should fallback version to unknown when not set', async () => {
      const original = {
        vercel: process.env.VERCEL,
        environment: process.env.VERCEL_ENV,
        sha: process.env.VERCEL_GIT_COMMIT_SHA,
        packageVersion: process.env.npm_package_version,
      };
      delete process.env.VERCEL;
      delete process.env.VERCEL_ENV;
      delete process.env.VERCEL_GIT_COMMIT_SHA;
      delete process.env.npm_package_version;
      mockPrisma.$queryRaw.mockResolvedValue([{ '1': 1 }]);
      try {
        const result = await controller.getDetailedHealth(makeRes());
        expect(result.version).toBe('unknown');
        expect(result.provider).toBe('local');
        expect(result.checks.artifact.status).toBe('up');
      } finally {
        restoreEnv('VERCEL', original.vercel);
        restoreEnv('VERCEL_ENV', original.environment);
        restoreEnv('VERCEL_GIT_COMMIT_SHA', original.sha);
        restoreEnv('npm_package_version', original.packageVersion);
      }
    });

    it('binds Vercel readiness to an exact Git commit SHA', async () => {
      const original = {
        vercel: process.env.VERCEL,
        environment: process.env.VERCEL_ENV,
        sha: process.env.VERCEL_GIT_COMMIT_SHA,
      };
      process.env.VERCEL = '1';
      process.env.VERCEL_ENV = 'production';
      process.env.VERCEL_GIT_COMMIT_SHA =
        'ABCDEF0123456789ABCDEF0123456789ABCDEF01';
      mockPrisma.$queryRaw.mockResolvedValue([{ '1': 1 }]);
      mockCache.isAvailable.mockReturnValue(true);
      try {
        const res = makeRes();
        const result = await controller.getDetailedHealth(res);
        expect(result.version).toBe('abcdef0123456789abcdef0123456789abcdef01');
        expect(result.provider).toBe('vercel');
        expect(result.checks.artifact.status).toBe('up');
        expect(result.checks.releaseAuthority.status).toBe('down');
        expect(result.status).toBe('degraded');
        expect(res.status).toHaveBeenCalledWith(503);
      } finally {
        restoreEnv('VERCEL', original.vercel);
        restoreEnv('VERCEL_ENV', original.environment);
        restoreEnv('VERCEL_GIT_COMMIT_SHA', original.sha);
      }
    });

    it('fails Vercel readiness closed when commit identity is absent', async () => {
      const original = {
        vercel: process.env.VERCEL,
        environment: process.env.VERCEL_ENV,
        sha: process.env.VERCEL_GIT_COMMIT_SHA,
      };
      process.env.VERCEL = '1';
      process.env.VERCEL_ENV = 'production';
      delete process.env.VERCEL_GIT_COMMIT_SHA;
      mockPrisma.$queryRaw.mockResolvedValue([{ '1': 1 }]);
      mockCache.isAvailable.mockReturnValue(true);
      try {
        const res = makeRes();
        const result = await controller.getDetailedHealth(res);
        expect(result.checks.artifact.status).toBe('down');
        expect(result.status).toBe('degraded');
        expect(res.status).toHaveBeenCalledWith(503);
      } finally {
        restoreEnv('VERCEL', original.vercel);
        restoreEnv('VERCEL_ENV', original.environment);
        restoreEnv('VERCEL_GIT_COMMIT_SHA', original.sha);
      }
    });

    it('fails Vercel readiness closed when commit identity is malformed', async () => {
      const original = {
        vercel: process.env.VERCEL,
        environment: process.env.VERCEL_ENV,
        sha: process.env.VERCEL_GIT_COMMIT_SHA,
      };
      process.env.VERCEL = '1';
      process.env.VERCEL_ENV = 'production';
      process.env.VERCEL_GIT_COMMIT_SHA = 'not-a-full-git-sha';
      mockPrisma.$queryRaw.mockResolvedValue([{ '1': 1 }]);
      mockCache.isAvailable.mockReturnValue(true);
      try {
        const res = makeRes();
        const result = await controller.getDetailedHealth(res);
        expect(result.version).not.toBe('not-a-full-git-sha');
        expect(result.checks.artifact.status).toBe('down');
        expect(result.status).toBe('degraded');
        expect(res.status).toHaveBeenCalledWith(503);
      } finally {
        restoreEnv('VERCEL', original.vercel);
        restoreEnv('VERCEL_ENV', original.environment);
        restoreEnv('VERCEL_GIT_COMMIT_SHA', original.sha);
      }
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
