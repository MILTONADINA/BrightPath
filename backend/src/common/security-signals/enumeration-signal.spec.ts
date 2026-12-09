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
  Param,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Prisma, security_audit_events } from '@prisma/client';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { PrismaService } from '../../prisma/prisma.service';
import request = require('supertest');
import { MemoryThrottlerStorage } from '../session-custody/login-chain.spec-helper';
import { EnumerationSignalInterceptor } from './enumeration-signal.interceptor';
import {
  ENUMERATION_EVENT_TYPE,
  ENUMERATION_MISS_THRESHOLD,
} from './enumeration-signal.helper';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const TEACHER = '00000000-0000-4000-8000-0000000000b1';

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
}

describe('AE-02 enumeration leaves a trace (INV-SEC-124)', () => {
  let app: INestApplication;
  let events: Prisma.security_audit_eventsCreateArgs[];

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
    const ref = await Test.createTestingModule({
      controllers: [ReadsController],
    }).compile();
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
    app.useGlobalInterceptors(
      new EnumerationSignalInterceptor(new MemoryThrottlerStorage(), prisma),
    );
    await app.init();
  });
  afterEach(async () => {
    await app.close();
  });

  const get = (path: string, user = true) => {
    const r = request(app.getHttpServer()).get(path);
    return user ? r.set('x-test-user', 'teacher') : r;
  };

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
