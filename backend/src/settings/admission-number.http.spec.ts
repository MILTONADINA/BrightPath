import request from 'supertest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { SettingsAiService } from './settings-ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { OrganizationTenantRootGuard } from '../organization/organization-tenant-root.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';

const TENANT = '11111111-2222-4333-8444-555555555555';

describe('SEC-050 next admission number over the production response pipeline', () => {
  let app: INestApplication;
  const read = jest.fn().mockResolvedValue(null);
  const claim = jest.fn();
  beforeAll(async () => {
    let number = 0;
    claim.mockImplementation(() =>
      Promise.resolve([{ current_number: ++number }]),
    );
    const module = await Test.createTestingModule({
      controllers: [SettingsController],
      providers: [
        SettingsAiService,
        {
          provide: PrismaService,
          useValue: {
            admission_number_settings: { findUnique: read },
            $queryRaw: claim,
          },
        },
        {
          provide: SettingsService,
          inject: [SettingsAiService],
          useFactory: (ai: SettingsAiService) => ({
            getNextAdmissionNumber: (tenant: string) =>
              ai.getNextAdmissionNumber(tenant),
          }),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(OrganizationTenantRootGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.use((req: { user?: object }, _res: unknown, next: () => void) => {
      req.user = { sub: 'school-admin', tenant_id: TENANT };
      next();
    });
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => app.close());
  it('returns an advancing string in the envelope when settings are absent', async () => {
    const first = await request(app.getHttpServer())
      .get('/settings/admission-numbers/next')
      .expect(200);
    const second = await request(app.getHttpServer())
      .get('/settings/admission-numbers/next')
      .expect(200);
    expect(first.body).toMatchObject({ success: true, data: '0001' });
    expect(second.body).toMatchObject({ success: true, data: '0002' });
    expect(read).toHaveBeenCalledWith({ where: { tenant_id: TENANT } });
    expect(claim).toHaveBeenCalledTimes(2);
    expect(first.body.meta).not.toHaveProperty('count');
  });
  it('preserves the configured number formatting', async () => {
    read.mockResolvedValueOnce({ prefix: 'ADM-', suffix: '/26', padding: 5 });
    const result = await request(app.getHttpServer())
      .get('/settings/admission-numbers/next')
      .expect(200);
    expect(result.body).toMatchObject({ success: true, data: 'ADM-00003/26' });
  });
});
