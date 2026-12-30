/**
 * PENDING-MIGRATION-COVERAGE: realtime_events @ 20260904120000_durable_realtime_event_feed.sql
 * PENDING-MIGRATION-COVERAGE: realtime_event_retention @ 20260904120000_durable_realtime_event_feed.sql
 */
import {
  ExecutionContext,
  ForbiddenException,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { EventFeedCursorService } from './event-feed-cursor.service';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

/**
 * The historic filename is retained because multiple invariant clauses cite it
 * as transport-boundary evidence. The gateway itself is intentionally gone:
 * ADR-003 replaces the long-lived process-local transport with one authenticated
 * request per durable cursor page.
 */
describe('durable event transport boundary (former gateway) [PENDING MIGRATION — NOT DEPLOYED: realtime_events] [PENDING MIGRATION — NOT DEPLOYED: realtime_event_retention]', () => {
  describe('mounted HTTP transport with a fixture-authenticated principal', () => {
    let app: INestApplication;
    let roles: jest.Mock;

    beforeEach(async () => {
      roles = jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]);
      const moduleRef = await Test.createTestingModule({
        controllers: [EventsController],
        providers: [
          EventsService,
          EventFeedCursorService,
          {
            provide: ConfigService,
            useValue: new ConfigService({
              SUPABASE_JWT_SECRET: 'transport-test-secret',
            }),
          },
          {
            provide: PrismaService,
            useValue: {
              user_roles: { findMany: roles },
              access_grants: { findMany: jest.fn().mockResolvedValue([]) },
              realtime_events: { findFirst: jest.fn().mockResolvedValue(null) },
              realtime_event_retention: {
                findUnique: jest.fn().mockResolvedValue(null),
              },
            },
          },
        ],
      })
        // This suite proves routing, DTO validation and real service behavior,
        // not provider credential verification or the production release guard.
        .overrideGuard(SupabaseGuard)
        .useValue({
          canActivate(context: ExecutionContext) {
            context.switchToHttp().getRequest().user = {
              sub: 'user-1',
              tenant_id: 'tenant-1',
            };
            return true;
          },
        })
        .compile();
      app = moduleRef.createNestApplication();
      app.setGlobalPrefix('api/v1');
      app.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
        }),
      );
      await app.init();
    });

    afterEach(async () => {
      await app?.close();
    });

    it('completes a finite JSON poll and rechecks revoked roles on the next request', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/events?limit=100')
        .timeout({ deadline: 2000 })
        .expect(200)
        .expect('Content-Type', /application\/json/);
      expect(response.body).toEqual({
        events: [],
        pagination: 'LIVE_KEYSET',
        next_cursor: expect.any(String),
        has_more: false,
        resync_required: false,
        retry_after_ms: 10_000,
      });
      expect(response.body.next_cursor).not.toBe('');
      expect(roles).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', user_id: 'user-1' },
        }),
      );
      roles.mockResolvedValue([]);
      await request(app.getHttpServer())
        .get('/api/v1/events')
        .timeout({ deadline: 2000 })
        .expect(403);
      expect(roles).toHaveBeenCalledTimes(2);
    });

    it('does not mount the retired stream endpoint', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/events/stream')
        .timeout({ deadline: 2000 })
        .expect(404);
      expect(roles).not.toHaveBeenCalled();
    });

    it.each([
      'token=not-a-credential',
      'tenant_id=other',
      'limit=101',
      'limit=0',
    ])('rejects invalid poll input before querying data: %s', async (query) => {
      await request(app.getHttpServer())
        .get(`/api/v1/events?${query}`)
        .timeout({ deadline: 2000 })
        .expect(400);
      expect(roles).not.toHaveBeenCalled();
    });
  });

  it('rebuilds current role context on every service poll', async () => {
    const prisma = {
      access_grants: { findMany: jest.fn().mockResolvedValue([]) },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([{ role: 'admin', organization_id: null }])
          .mockResolvedValueOnce([]),
      },
      realtime_events: { findFirst: jest.fn().mockResolvedValue(null) },
      realtime_event_retention: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
    };
    const cursors = new EventFeedCursorService(
      new ConfigService({ SUPABASE_JWT_SECRET: 'transport-test-secret' }),
    );
    const service = new EventsService(
      prisma as unknown as PrismaService,
      cursors,
    );
    const principal = { tenantId: 'tenant-1', userId: 'user-1' };

    await expect(service.list(principal, { limit: 25 })).resolves.toMatchObject(
      {
        resync_required: false,
      },
    );
    await expect(service.list(principal, { limit: 25 })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.user_roles.findMany).toHaveBeenCalledTimes(2);
  });

  it('places verified bearer and role guards on every feed request', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, EventsController)).toEqual([
      SupabaseGuard,
      RolesGuard,
    ]);
  });
});
