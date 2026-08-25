import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { SecurityController } from './security.controller';
import { SecurityService } from './security.service';
import { SecuritySettingsService } from './security-settings.service';

describe('GET /security/sessions/me route contract', () => {
  let app: INestApplication;
  const security = { executeFetchUserSessions: jest.fn() };
  const settings = { getSessionDetails: jest.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SecurityController],
      providers: [
        { provide: SecurityService, useValue: security },
        { provide: SecuritySettingsService, useValue: settings },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            sub: 'caller-1',
            tenant_id: 'tenant-1',
            sessionId: 'jwt-session-1',
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SameTenantUserGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => app.close());

  beforeEach(() => jest.clearAllMocks());

  it('is explicitly role-agnostic while retaining authentication', () => {
    expect(
      Reflect.getMetadata(
        SKIP_ROLES_KEY,
        SecurityController.prototype.getMySessionDetails,
      ),
    ).toBe(true);
  });

  it('wins over :userId and cannot be redirected to another user by input', async () => {
    const sessions = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        user_id: 'caller-1',
        device_type: 'desktop',
        is_current: true,
      },
    ];
    settings.getSessionDetails.mockResolvedValue(sessions);

    const response = await request(app.getHttpServer())
      .get('/api/v1/security/sessions/me?userId=victim-1')
      .expect(200);

    expect(response.body).toEqual(sessions);
    expect(settings.getSessionDetails).toHaveBeenCalledWith(
      'caller-1',
      'tenant-1',
      'jwt-session-1',
      { tenantWide: true, organizationIds: [] },
    );
    expect(security.executeFetchUserSessions).not.toHaveBeenCalled();
  });
});
