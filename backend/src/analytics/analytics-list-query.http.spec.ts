import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AnalyticsRiskController } from './analytics-risk.controller';
import { AnalyticsRiskService } from './analytics-risk.service';
import { ReportTemplatesController } from './report-templates.controller';
import { ReportTemplatesService } from './report-templates.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { FeatureEntitlementGuard } from '../entitlements/feature-entitlement.guard';

describe('analytics list endpoints: @Query wiring and 400 validation', () => {
  let app: INestApplication;
  const risk = { listAlerts: jest.fn() };
  const templates = { list: jest.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AnalyticsRiskController, ReportTemplatesController],
      providers: [
        { provide: AnalyticsRiskService, useValue: risk },
        { provide: ReportTemplatesService, useValue: templates },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          const req = ctx.switchToHttp().getRequest();
          req.user = { sub: 'u1', userId: 'u1', tenant_id: 't1' };
          req.organizationScope = { tenantWide: true, organizationIds: [] };
          req.authorizedRoleRows = [{ role: 'admin', organization_id: null }];
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FeatureEntitlementGuard)
      .useValue({ canActivate: () => true })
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
  beforeEach(() => {
    risk.listAlerts.mockReset().mockResolvedValue({ data: [], meta: {} });
    templates.list.mockReset().mockResolvedValue({ data: [], meta: {} });
  });

  it.each(['/analytics/risk/alerts', '/reports/templates'])(
    '%s rejects limit=5.7, limit=101, limit=0 and the removed page param',
    async (path) => {
      for (const qs of ['limit=5.7', 'limit=101', 'limit=0', 'page=2']) {
        await request(app.getHttpServer()).get(`${path}?${qs}`).expect(400);
      }
    },
  );

  it('risk alerts pass limit, after and filters through the query DTO', async () => {
    await request(app.getHttpServer())
      .get('/analytics/risk/alerts?limit=10&after=abc&status=new&severity=high')
      .expect(200);
    expect(risk.listAlerts).toHaveBeenCalledWith(
      'u1',
      'new',
      'high',
      expect.anything(),
      { limit: 10, after: 'abc' },
    );
  });

  it('report templates pass limit and after through the query DTO', async () => {
    await request(app.getHttpServer())
      .get('/reports/templates?limit=7&after=abc')
      .expect(200);
    expect(templates.list).toHaveBeenCalledWith(
      't1',
      expect.objectContaining({ limit: 7, after: 'abc' }),
    );
  });
});
