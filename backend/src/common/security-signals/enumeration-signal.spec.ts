import { prismaPromise } from '../testing/prisma-sql.spec-helper';
/**
 * Round 1b AE-02 / INV-SEC-124: 100 sequential random-id reads by one
 * principal, answered 97 times not-found, produce exactly one operator-readable
 * security event; paging a list (200s) and a handful of stale links produce
 * none. Driven through the real interceptor, a real Nest router and the shared
 * counter store twin.
 */
import {
  Controller,
  Get,
  NotFoundException,
  ForbiddenException,
  Logger,
  Module,
  Param,
  type INestApplication,
  type Provider,
  type Type,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Prisma, security_audit_events } from '@prisma/client';
import { getStorageToken, type ThrottlerStorage } from '@nestjs/throttler';
import { PrismaService } from '../../prisma/prisma.service';
import request = require('supertest');
import { MemoryThrottlerStorage } from '../session-custody/login-chain.spec-helper';
import { CommonModule } from '../common.module';
import { EnumerationSignalInterceptor } from './enumeration-signal.interceptor';
import {
  ENUMERATION_EVENT_TYPE,
  ENUMERATION_MISS_THRESHOLD,
} from './enumeration-signal.helper';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const TEACHER = '00000000-0000-4000-8000-0000000000b1';

// Load the real registration metadata without reading .env or booting providers.
const configForRoot = jest
  .spyOn(ConfigModule, 'forRoot')
  .mockReturnValue(Promise.resolve({ module: ConfigModule }));
const { AppModule } =
  jest.requireActual<typeof import('../../app.module')>('../../app.module');
configForRoot.mockRestore();

function boundaryProviders(module: Type<unknown>): Provider[] {
  const providers = Reflect.getMetadata('providers', module) as Provider[];
  return providers.filter(
    (provider) =>
      provider === EnumerationSignalInterceptor ||
      (typeof provider === 'object' &&
        (provider.provide === APP_FILTER ||
          (provider.provide === APP_INTERCEPTOR &&
            (('useExisting' in provider &&
              provider.useExisting === EnumerationSignalInterceptor) ||
              ('useClass' in provider &&
                provider.useClass === EnumerationSignalInterceptor))))),
  );
}

// Preserve the production root/imported-module topology and provider order;
// unrelated business providers are omitted, not the exception boundaries.
@Module({
  providers: boundaryProviders(CommonModule),
  exports: (Reflect.getMetadata('exports', CommonModule) as unknown[]).filter(
    (provider) => provider === EnumerationSignalInterceptor,
  ),
})
class ImportedBoundaryModule {}

@Controller()
class ReadsController {
  @Get('classes/:id')
  one(@Param('id') id: string) {
    if (id !== 'mine') throw new NotFoundException();
    return { id };
  }
  @Get('students/:id')
  student(@Param('id') _id: string) {
    throw new NotFoundException();
  }
  @Get('classes')
  list() {
    return [];
  }
  @Get('failures/:id')
  failure() {
    throw new Error('internal-read-failure');
  }
}

describe('AE-02 enumeration leaves a trace (INV-SEC-124)', () => {
  let app: INestApplication;
  let events: Prisma.security_audit_eventsCreateArgs[];
  let storage: MemoryThrottlerStorage;

  beforeEach(async () => {
    events = [];
    const prisma = new PrismaService();
    const event: security_audit_events = {
      id: '00000000-0000-4000-8000-0000000000e1',
      tenant_id: TENANT,
      user_id: TEACHER,
      event_type: ENUMERATION_EVENT_TYPE,
      severity: 'high',
      description: 'Enumeration suspected',
      assertion_class: 'SERVER_AUTHORITATIVE',
      ip_address: null,
      user_agent: null,
      metadata: null,
      resolved: false,
      resolved_at: null,
      resolved_by: null,
      created_at: new Date(0),
      updated_at: new Date(0),
      provisioning_cleanup_claim: null,
      provisioning_identity_attached: false,
    };
    jest
      .spyOn(prisma.security_audit_events, 'create')
      .mockImplementation((args) =>
        Object.assign(
          prismaPromise(() => {
            events.push(args);
            return event;
          }),
          {
            users_security_audit_events_resolved_byTousers: jest.fn(),
            tenants: jest.fn(),
            users_security_audit_events_user_idTousers: jest.fn(),
          },
        ),
      );
    expect(Reflect.getMetadata('imports', AppModule)).toContain(CommonModule);
    storage = new MemoryThrottlerStorage();
    const signal = new EnumerationSignalInterceptor(storage, prisma);
    const ref = await Test.createTestingModule({
      imports: [ImportedBoundaryModule],
      controllers: [ReadsController],
      providers: [
        ...boundaryProviders(AppModule),
        { provide: getStorageToken(), useValue: storage },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideProvider(EnumerationSignalInterceptor)
      .useValue(signal)
      .compile();
    app = ref.createNestApplication();
    app.use(
      (
        req: { user?: unknown; headers: Record<string, string> },
        _res: unknown,
        next: () => void,
      ) => {
        if (req.headers['x-test-user'] === 'teacher') {
          req.user = { sub: TEACHER, tenant_id: TENANT };
        }
        next();
      },
    );
    app.useGlobalGuards({
      canActivate(context) {
        const req = context
          .switchToHttp()
          .getRequest<{ headers: Record<string, string> }>();
        if (req.headers['x-test-guard'] === 'deny')
          throw new ForbiddenException();
        return true;
      },
    });
    await app.init();
  });
  afterEach(async () => {
    await app.close();
  });

  const get = (path: string, user = true) => {
    const r = request(app.getHttpServer()).get(path);
    return user ? r.set('x-test-user', 'teacher') : r;
  };

  it('a handler miss observed by both production boundaries charges exactly once', async () => {
    const increment = jest.spyOn(storage, 'increment');
    await get('/classes/single-miss').expect(404);
    expect(increment).toHaveBeenCalledTimes(1);
    expect(events).toHaveLength(0);
  });

  it('guard-origin forbidden reads count once alongside handler misses', async () => {
    for (let i = 0; i < 15; i += 1) {
      await get(`/classes/handler${i}`).expect(404);
      expect(events).toHaveLength(0);
      await get(`/students/guard${i}`).set('x-test-guard', 'deny').expect(403);
      if (i < 14) expect(events).toHaveLength(0);
    }
    expect(events).toHaveLength(1);
    expect(events[0].data.event_type).toBe(ENUMERATION_EVENT_TYPE);
  });

  it('production filter topology records 30 guard refusals before returning the canonical envelope', async () => {
    for (let i = 0; i < ENUMERATION_MISS_THRESHOLD; i += 1) {
      const response = await get(`/students/guard${i}`)
        .set('x-test-guard', 'deny')
        .expect(403);
      expect(response.body).toMatchObject({
        success: false,
        data: null,
        error: { code: 'FORBIDDEN', message: 'Forbidden' },
      });
      expect(response.headers['cache-control']).toContain('no-store');
      if (i < ENUMERATION_MISS_THRESHOLD - 1) expect(events).toHaveLength(0);
    }
    console.log(
      `VERIFIER_FILTER_TOPOLOGY guard_refusals=${ENUMERATION_MISS_THRESHOLD} events=${events.length}`,
    );
    expect(events).toHaveLength(1);
    expect(events[0].data).toMatchObject({
      tenant_id: TENANT,
      user_id: TEACHER,
      event_type: ENUMERATION_EVENT_TYPE,
      assertion_class: 'SERVER_AUTHORITATIVE',
      metadata: { last_route: '/students/:id' },
    });
    expect(JSON.stringify(events[0].data)).not.toContain('guard29');
  });

  it('the production catch-all still redacts non-HTTP failures without metering them', async () => {
    const errorLog = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const increment = jest.spyOn(storage, 'increment');
    try {
      const response = await get('/failures/one').expect(500);
      expect(response.body).toMatchObject({
        success: false,
        data: null,
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'An unexpected error occurred. Please try again later.',
        },
      });
      expect(JSON.stringify(response.body)).not.toContain(
        'internal-read-failure',
      );
      expect(increment).not.toHaveBeenCalled();
      expect(events).toHaveLength(0);
    } finally {
      errorLog.mockRestore();
    }
  });

  it('a failed observer in the production filter leaves a guard refusal unchanged', async () => {
    jest.spyOn(storage, 'increment').mockRejectedValue(new Error('store down'));
    const response = await get('/students/refused')
      .set('x-test-guard', 'deny')
      .expect(403);
    expect(response.body).toMatchObject({
      success: false,
      data: null,
      error: { code: 'FORBIDDEN', message: 'Forbidden' },
    });
    expect(events).toHaveLength(0);
  });

  it('100 random-id lookups (97 misses) across two routes write one server-authoritative security event for that principal and tenant', async () => {
    for (let i = 0; i < 100; i += 1) {
      const path =
        i < 3 ? '/classes/mine' : i % 2 ? `/classes/r${i}` : `/students/r${i}`;
      await get(path);
    }
    expect(events).toHaveLength(1);
    expect(events[0].data).toMatchObject({
      tenant_id: TENANT,
      user_id: TEACHER,
      event_type: ENUMERATION_EVENT_TYPE,
      severity: 'high',
      assertion_class: 'SERVER_AUTHORITATIVE',
    });
    expect(JSON.stringify(events[0].data)).not.toMatch(/r\d+/);
  });

  describe('rolling window: a burst split across a bucket boundary is still seen', () => {
    const BOUNDARY =
      Math.ceil(Date.UTC(2026, 11, 8, 10, 0, 0) / 60_000) * 60_000;
    let now = BOUNDARY;
    beforeEach(() => {
      jest.spyOn(Date, 'now').mockImplementation(() => now);
    });
    afterEach(() => {
      jest.restoreAllMocks();
    });
    const misses = async (n: number, tag: string) => {
      for (let i = 0; i < n; i += 1)
        await get(`/classes/${tag}${i}`).expect(404);
    };

    it('29 misses just before a boundary and 29 just after raise exactly one event and refuse nothing', async () => {
      now = BOUNDARY - 2_000;
      await misses(ENUMERATION_MISS_THRESHOLD - 1, 'before');
      expect(events).toHaveLength(0);
      now = BOUNDARY + 1_000;
      await misses(ENUMERATION_MISS_THRESHOLD - 1, 'after');
      expect(events).toHaveLength(1);
    });

    it('29 misses, a quiet bucket, then 29 more raise none', async () => {
      now = BOUNDARY - 2_000;
      await misses(ENUMERATION_MISS_THRESHOLD - 1, 'one');
      now = BOUNDARY + 2 * 60_000 + 1_000;
      await misses(ENUMERATION_MISS_THRESHOLD - 1, 'two');
      expect(events).toHaveLength(0);
    });

    it('29 misses early in one bucket and 29 just after it ends do not need to be in the same bucket to be seen', async () => {
      now = BOUNDARY - 50_000;
      await misses(ENUMERATION_MISS_THRESHOLD - 1, 'early');
      now = BOUNDARY + 5_000;
      await misses(ENUMERATION_MISS_THRESHOLD - 1, 'late');
      expect(events).toHaveLength(1);
    });
  });

  it('list paging and a few stale links are never signalled, and nothing is ever refused', async () => {
    for (let i = 0; i < 200; i += 1) await get('/classes').expect(200);
    for (let i = 0; i < ENUMERATION_MISS_THRESHOLD - 1; i += 1) {
      await get(`/classes/gone${i}`).expect(404);
    }
    expect(events).toHaveLength(0);
  });

  it('the signal is written before the original answer is sent (awaited, not fire-and-forget)', async () => {
    for (let i = 0; i < ENUMERATION_MISS_THRESHOLD - 1; i += 1) {
      await get(`/classes/pre${i}`).expect(404);
    }
    expect(events).toHaveLength(0);
    await get('/classes/the-threshold-one').expect(404);
    // No flush between the response and this assertion.
    expect(events).toHaveLength(1);
  });

  it("a failing counter or write never changes the caller's answer", async () => {
    const failing: ThrottlerStorage = {
      increment: () => Promise.reject(new Error('store down')),
    };
    const ref = await Test.createTestingModule({
      controllers: [ReadsController],
    }).compile();
    const other = ref.createNestApplication();
    other.use((req: { user?: unknown }, _res: unknown, next: () => void) => {
      req.user = { sub: TEACHER, tenant_id: TENANT };
      next();
    });
    other.useGlobalInterceptors(
      new EnumerationSignalInterceptor(failing, new PrismaService()),
    );
    await other.init();
    await request(other.getHttpServer()).get('/classes/x').expect(404);
    await other.close();
  });

  it('an anonymous caller is not attributed to anyone', async () => {
    for (let i = 0; i < 60; i += 1)
      await get(`/classes/x${i}`, false).expect(404);
    expect(events).toHaveLength(0);
  });
});
