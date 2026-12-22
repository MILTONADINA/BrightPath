import {
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  Post,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { Public } from '../auth/public.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CacheService } from '../cache/cache.service';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  account,
  day,
  now,
  scope,
} from '../tenancy-lifecycle/trial-lifecycle.spec-helper';
import { SchoolReadOnlyGuard } from './school-read-only.guard';
import { SchoolStandingController } from './school-standing.controller';
import { AllowWhileReadOnly } from './school-standing.decorator';
import { SCHOOL_STANDING, SchoolStanding } from './school-standing.service';

const OTHER = '20000000-0000-4000-8000-0000000000b2';
const PLAIN = '20000000-0000-4000-8000-0000000000c3';

/** Stands for BFF intake: the principal is server state keyed by a test name. */
class ProbePrincipalGuard implements CanActivate {
  static tenants = new Map<string, string>();
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string>;
      user?: { tenant_id: string };
    }>();
    const tenant = ProbePrincipalGuard.tenants.get(
      request.headers['x-probe-principal'],
    );
    if (tenant) request.user = { tenant_id: tenant };
    return true;
  }
}

@Controller('probe')
class StandingProbeController {
  @Get('records')
  read() {
    return { ok: true };
  }
  @Post('records')
  write() {
    return { ok: true };
  }
  @Post('billing')
  @SkipSubscription()
  skipSubscriptionWrite() {
    return { ok: true };
  }
  @Post('exports')
  @AllowWhileReadOnly()
  export() {
    return { ok: true };
  }
  @Post('public')
  @Public()
  open() {
    return { ok: true };
  }
}

/** The real read-only and subscription guards in AppModule's order. */
async function standingProbeApp(
  prisma: object,
  standing: SchoolStanding,
): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers: [StandingProbeController, SchoolStandingController],
    providers: [
      { provide: PrismaService, useValue: prisma },
      { provide: CacheService, useValue: { isAvailable: () => false } },
      { provide: SCHOOL_STANDING, useValue: standing },
      { provide: APP_GUARD, useClass: ProbePrincipalGuard },
      { provide: APP_GUARD, useClass: SchoolReadOnlyGuard },
      { provide: APP_GUARD, useClass: SubscriptionGuard },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = module.createNestApplication();
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return app;
}

describe('INV-AUTHZ-555 read-only school at the global request boundary', () => {
  let at = now;
  let admitted = true;
  let row = account();
  let reads = 0;
  let app: INestApplication;

  const queryRaw = jest.fn(
    (statement: { text?: string; values: unknown[] }) => {
      const values = statement.values;
      const known = values.includes(scope.tenantId);
      if (String(statement.text).includes('SELECT school_id'))
        return Promise.resolve(known ? [{ school_id: scope.schoolId }] : []);
      reads += 1;
      return Promise.resolve(known ? [row] : []);
    },
  );
  const prisma = {
    $queryRaw: queryRaw,
    tenant_subscription: { findUnique: jest.fn().mockResolvedValue(null) },
  };
  const call = (verb: 'get' | 'post', path: string, who: string = 'trial') =>
    request(app.getHttpServer())[verb](path).set('x-probe-principal', who);

  beforeAll(async () => {
    ProbePrincipalGuard.tenants.set('trial', scope.tenantId);
    ProbePrincipalGuard.tenants.set('other', OTHER);
    ProbePrincipalGuard.tenants.set('plain', PLAIN);
    app = await standingProbeApp(
      prisma,
      new SchoolStanding(
        prisma,
        {
          assertPractice: () => {
            if (!admitted) throw new Error('refused');
          },
        },
        { now: () => at },
      ),
    );
  });
  afterAll(() => app.close());
  beforeEach(() => {
    at = now;
    admitted = true;
    row = account();
    reads = 0;
  });

  it('allows writes during the trial although no paid subscription exists', async () => {
    await call('post', '/probe/records').expect(201);
    await call('get', '/probe/records').expect(200);
  });

  it('refuses every write route at the end instant and keeps reads and export', async () => {
    at = new Date(row.endsAt.getTime() - 1);
    await call('post', '/probe/records').expect(201);
    at = row.endsAt;
    for (const path of ['/probe/records', '/probe/billing']) {
      const refused = await call('post', path).expect(402);
      expect(refused.body.error.code).toBe('SUBSCRIPTION.INACTIVE');
    }
    await call('get', '/probe/records').expect(200);
    await call('post', '/probe/exports').expect(201);
    await call('post', '/probe/public').expect(201);
  });

  it('takes one snapshot per request and none across requests', async () => {
    await call('get', '/practice/school-standing').expect(200);
    expect(reads).toBe(1);
    await call('get', '/practice/school-standing').expect(200);
    expect(reads).toBe(2);
  });

  it('returns the caller school state and days left only', async () => {
    at = new Date(row.endsAt.getTime() - 3 * day);
    const reply = await call(
      'get',
      `/practice/school-standing?tenant_id=${OTHER}`,
    ).expect(200);
    expect(reply.body).toEqual({
      state: 'trial',
      daysLeft: 3,
      trialEndsAt: row.endsAt.toISOString(),
      mayWrite: true,
    });
    const other = await call(
      'get',
      `/practice/school-standing?tenant_id=${scope.tenantId}`,
      'other',
    );
    expect(other.status).not.toBe(200);
    expect(JSON.stringify(other.body)).not.toContain(row.endsAt.toISOString());
  });

  it('leaves a tenant without a trial record to the subscription guard', async () => {
    const refused = await call('get', '/probe/records', 'plain').expect(402);
    expect(refused.body.error.code).toBe('SUBSCRIPTION.INACTIVE');
    await call('get', '/practice/school-standing', 'plain').expect(402);
  });

  it('gives no access when the runtime does not admit practice sign-up', async () => {
    admitted = false;
    await call('get', '/probe/records').expect(402);
    expect(reads).toBe(0);
  });

  it('does not admit a restricted school', async () => {
    row = account({ tenantStatus: 'suspended' });
    await call('get', '/probe/records').expect(402);
    await call('post', '/probe/exports').expect(402);
  });

  it('refuses the standing read where practice sign-up is not admitted', async () => {
    admitted = false;
    const controller = new SchoolStandingController(
      new SchoolStanding(prisma, {
        assertPractice: () => {
          throw new Error('refused');
        },
      }),
    );
    await expect(
      controller.read({} as Parameters<SchoolStandingController['read']>[0]),
    ).rejects.toMatchObject({
      response: { code: 'RELEASE.OPERATION.DISABLED' },
    });
  });

  it('never serves one request snapshot to a second tenant', async () => {
    const standing = new SchoolStanding(prisma, {
      assertPractice: () => undefined,
    });
    const held = {};
    await expect(
      standing.snapshot(held, scope.tenantId),
    ).resolves.toMatchObject({ tenantId: scope.tenantId });
    await expect(standing.snapshot(held, OTHER)).rejects.toThrow(
      'TRIAL_SCOPE_UNAVAILABLE',
    );
  });

  it('is registered globally, ahead of the subscription guard', () => {
    // Read as text: importing AppModule needs a configured environment.
    const source = readFileSync(join(__dirname, '../app.module.ts'), 'utf8');
    const guard = (name: string) =>
      source.indexOf(`{ provide: APP_GUARD, useClass: ${name} }`);
    expect(guard('SchoolReadOnlyGuard')).toBeGreaterThan(-1);
    expect(guard('SchoolReadOnlyGuard')).toBeLessThan(
      guard('SubscriptionGuard'),
    );
  });
});
