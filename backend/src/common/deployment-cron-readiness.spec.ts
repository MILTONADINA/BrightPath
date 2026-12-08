import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  CRON_AUTHENTICATION_HEALTH,
  HealthController,
} from './health.controller';
import { cronAuthenticationHealth } from './cron-authentication-health.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import * as authority from './health-release-authority.helper';
import { ResponseInterceptor } from './interceptors/response.interceptor';

describe('INV-SEC-144 production cron readiness over HTTP', () => {
  let app: INestApplication;
  const saved = { ...process.env };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: CRON_AUTHENTICATION_HEALTH,
          useValue: cronAuthenticationHealth,
        },
        { provide: PrismaService, useValue: { $queryRaw: async () => [1] } },
        { provide: CacheService, useValue: { isAvailable: () => true } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    // Isolate cron readiness: an installed release must not hide missing auth.
    jest
      .spyOn(authority, 'measureReleaseAuthorityInstallation')
      .mockResolvedValue({ installed: true });
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  });

  afterEach(() => {
    for (const name of ['NODE_ENV', 'VERCEL', 'VERCEL_ENV', 'CRON_SECRET']) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  it.each([undefined, '', '   '])(
    'reports 503 and a names-only cron finding with missing/blank configuration (%p)',
    async (secret) => {
      process.env.NODE_ENV = 'production';
      delete process.env.VERCEL;
      delete process.env.VERCEL_ENV;
      if (secret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = secret;
      const response = await request(app.getHttpServer())
        .get('/api/v1/health/detailed')
        .expect(503);
      expect(response.body.data).toMatchObject({
        status: 'degraded',
        checks: {
          database: { status: 'up' },
          cache: { status: 'up' },
          releaseAuthority: { status: 'up' },
          cron: { status: 'down', finding: 'CRON_SECRET_NOT_CONFIGURED' },
        },
      });
      const liveness = await request(app.getHttpServer())
        .get('/api/v1/health')
        .expect(200);
      expect(liveness.body.data.status).toBe('ok');
    },
  );

  it('reports the cron failure on Vercel even if NODE_ENV claims test', async () => {
    process.env.NODE_ENV = 'test';
    process.env.VERCEL = '1';
    delete process.env.CRON_SECRET;
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/detailed')
      .expect(503);
    expect(response.body.data.checks.cron).toEqual({
      status: 'down',
      finding: 'CRON_SECRET_NOT_CONFIGURED',
    });
  });

  it('recovers to 200 with configured authentication without exposing its value', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    process.env.CRON_SECRET = 'disposable-cron-readiness-placeholder';
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/detailed')
      .expect(200);
    expect(response.body.data.status).toBe('healthy');
    expect(response.body.data.checks.cron).toEqual({ status: 'up' });
    expect(response.text).not.toContain(process.env.CRON_SECRET);
  });

  it('keeps isolated development/test health usable without scheduled work', async () => {
    process.env.NODE_ENV = 'test';
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.CRON_SECRET;
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/detailed')
      .expect(200);
    expect(response.body.data.checks.cron).toEqual({ status: 'up' });
  });
});
