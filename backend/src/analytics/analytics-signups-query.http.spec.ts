import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AnalyticsMetricsController } from './analytics-metrics.controller';
import { StatsService } from './stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('GET /analytics/signups/recent query validation', () => {
  let app: INestApplication;
  const stats = { getRecentSignups: jest.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AnalyticsMetricsController],
      providers: [{ provide: StatsService, useValue: stats }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest().user = {
            sub: 'u1',
            userId: 'u1',
            tenant_id: 't1',
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest().authorizedRoleRows = [
            { role: 'admin', organization_id: null },
          ];
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => stats.getRecentSignups.mockReset().mockResolvedValue([]));

  it.each(['99999999999', '0', '-1', '367', 'abc'])(
    'rejects days=%s with 400 before it reaches the date math',
    async (days) => {
      await request(app.getHttpServer())
        .get('/analytics/signups/recent')
        .query({ days })
        .expect(400);
      expect(stats.getRecentSignups).not.toHaveBeenCalled();
    },
  );

  it('forwards a valid days value and defaults an absent one to 30', async () => {
    await request(app.getHttpServer())
      .get('/analytics/signups/recent')
      .query({ days: '7' })
      .expect(200);
    expect(stats.getRecentSignups).toHaveBeenLastCalledWith(
      'u1',
      7,
      expect.objectContaining({ tenantId: 't1' }),
    );
    await request(app.getHttpServer())
      .get('/analytics/signups/recent')
      .expect(200);
    expect(stats.getRecentSignups).toHaveBeenLastCalledWith(
      'u1',
      30,
      expect.objectContaining({ tenantId: 't1' }),
    );
  });
});
