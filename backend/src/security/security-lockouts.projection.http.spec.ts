import { ExecutionContext, INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuditDisclosureGuard } from '../audit/audit-disclosure.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { SecurityLockoutsController } from './security-lockouts.controller';
import { SecurityLockoutsGuard } from './security-lockouts.guard';
import { SecurityLockoutsService } from './security-lockouts.service';

/** INV-SEC-253: exercise the production response boundary, not the service mapper. */
describe('SEC-092 lockout HTTP response projection', () => {
  let app: INestApplication;
  const occurredAt = new Date('2026-12-12T12:00:00.000Z');
  const list = jest.fn(async () => ({
    data: [
      {
        occurred_at: occurredAt,
        route_class: 'login',
        ceiling: 'pair',
        window_seconds: 900,
        id: 'private-fact-1',
        tenant_id: 'tenant-a',
        identifier_hash: 'private-account-hash',
        source_hash: 'private-source-hash',
        attempt_metadata: { address: '203.0.113.7' },
      },
    ],
    pagination: 'LIVE_KEYSET',
    next_cursor: null,
    page: 1,
    limit: 20,
    has_more: false,
    internal_identifier: 'private-page-1',
  }));

  beforeAll(async () => {
    const builder = Test.createTestingModule({
      controllers: [SecurityLockoutsController],
      providers: [{ provide: SecurityLockoutsService, useValue: { list } }],
    });
    builder.overrideGuard(SupabaseGuard).useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest().user = {
          sub: 'security-user',
          tenant_id: 'tenant-a',
        };
        return true;
      },
    });
    for (const guard of [
      RolesGuard,
      SecurityLockoutsGuard,
      AuditDisclosureGuard,
    ]) {
      builder.overrideGuard(guard).useValue({ canActivate: () => true });
    }
    const module = await builder.compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  });
  afterAll(async () => app.close());
  afterEach(() => jest.restoreAllMocks());

  it('returns only declared page and event fields even if the service supplies private extras', async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const response = await request(app.getHttpServer())
      .get('/api/v1/security/lockouts')
      .expect(200);
    expect(response.body.data).toEqual({
      data: [
        {
          occurred_at: occurredAt.toISOString(),
          route_class: 'login',
          ceiling: 'pair',
          window_seconds: 900,
        },
      ],
      pagination: 'LIVE_KEYSET',
      next_cursor: null,
      page: 1,
      limit: 20,
      has_more: false,
    });
    expect(response.body.success).toBe(true);
    expect(list).toHaveBeenCalledWith('tenant-a', {});
  });
});
