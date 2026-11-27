/**
 * Route-resolution regression test for the notifications module.
 *
 * DELETE /notifications/device-token is a LITERAL route on
 * NotificationBroadcastController that must resolve to unregisterDeviceToken —
 * NOT be captured by NotificationController's @Delete(':id') (ParseUUIDPipe),
 * which would reject "device-token" as a non-UUID with HTTP 400 (silently
 * making mobile push-unregistration a dead endpoint on logout / token refresh).
 *
 * In NestJS this is governed by controller registration ORDER in the module
 * (Express matches first-registered-first). This spec imports the REAL
 * NotificationModule, so if anyone reorders the controllers array, it fails —
 * the empirical guard the isolated controller unit specs can't provide (they
 * test handlers directly, never the router). Mirrors
 * classes-route-order.integration.spec.ts.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ExecutionContext } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import request = require('supertest');
import { NotificationModule } from './notification.module';
import { NotificationDeliveryService } from './notification-delivery.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';

const prisma = {
  // unregisterDeviceToken → removeDeviceTokens → a single atomic $executeRaw
  // UPDATE (0 rows affected here is a no-op), which drives a 200.
  tenant_settings: {
    findFirst: jest.fn().mockResolvedValue(null),
    update: jest.fn(),
  },
  $executeRaw: jest.fn().mockResolvedValue(0),
  notifications: {
    updateMany: jest.fn().mockResolvedValue({ count: 2 }),
  },
  profiles: {
    findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
  },
};

const supabase = { getClient: jest.fn() };

const setUser = {
  canActivate: (ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest();
    req.user = { sub: 'u1', tenant_id: 't1' };
    return true;
  },
};

describe('notifications route resolution (literal device-token vs :id)', () => {
  jest.setTimeout(60000);
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      // ConfigModule: NotificationPushService injects ConfigService (FCM config).
      // Push stays REAL — its unregisterDeviceToken is the handler under test —
      // and its onModuleInit no-ops gracefully with no FCM creds configured.
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        NotificationModule,
      ],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      // Override PrismaService directly — NotificationModule imports the real
      // PrismaModule, so a @Global mock module would be shadowed; overrideProvider
      // forces the mock into every injection point.
      .overrideProvider(PrismaService)
      .useValue(prisma)
      // NotificationModule reaches SupabaseModule through EntitlementsModule.
      // This route never consumes storage, but the real SupabaseService creates
      // a client at app.init and correctly rejects the canonical verifier's
      // masked credentials. Preserve the observable provider contract without
      // admitting the developer's .env into this isolated router test.
      .overrideProvider(SupabaseService)
      .useValue(supabase)
      .overrideGuard(SupabaseGuard)
      .useValue(setUser)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      // Delivery is never on the device-token path and needs QueueService; stub
      // it so the module bootstraps. (Push is kept real — see above.)
      .overrideProvider(NotificationDeliveryService)
      .useValue({})
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('DELETE /notifications/device-token resolves to unregisterDeviceToken (NOT the :id 400)', async () => {
    const res = await request(app.getHttpServer())
      .delete('/api/v1/notifications/device-token')
      .send({ token: 'fcm-token-abc' })
      .expect(200);
    expect(res.body.success).toBe(true);
    // Proves the handler ran (the :id ParseUUIDPipe would have 400'd first):
    // the atomic removeDeviceTokens UPDATE is bound with the user's row key.
    expect(prisma.$executeRaw).toHaveBeenCalled();
    const sql = prisma.$executeRaw.mock.calls[0][0] as { values: unknown[] };
    expect(sql.values).toContain('device_tokens_u1');
    expect(sql.values).toContain('fcm-token-abc');
  });

  it('DELETE /notifications/read-all reaches the literal handler before :id', async () => {
    await request(app.getHttpServer())
      .delete('/api/v1/notifications/read-all')
      .expect(200);

    expect(prisma.notifications.updateMany).toHaveBeenCalledWith({
      where: {
        recipient_id: 'u1',
        tenant_id: 't1',
        status: 'read',
        deleted_at: null,
      },
      data: { deleted_at: expect.any(Date) },
    });
  });
});
