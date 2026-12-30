/**
 * Feature 36 FR-003 / US-36.1 (BP-REVOCATION-001; BP-BLUEPRINT-0096-R01-AC-001,
 * BP-BLUEPRINT-0155-R02-AC-001): the durable authority generation is enforced
 * on the WIRED path. Both guards are global APP_GUARDs in AppModule after the
 * principal-resolving guards, and an HTTP request through a real Nest app on
 * "instance B" is denied after a revocation committed on "instance A", with
 * no TTL window. Public and unauthenticated routes pass unchanged.
 */
import { Controller, Get, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { Public } from '../auth/public.decorator';
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import { CacheService } from '../cache/cache.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthorityGenerationGuard } from './authority-generation.guard';
import { AuthorityGenerationService } from './authority-generation.service';
import {
  bumpPrincipalAuthority,
  bumpTenantAuthority,
} from './authority-generation-bump.helper';
import { LifecycleBoundaryGuard } from './lifecycle-boundary.guard';
import {
  ADMIN_A,
  makeTwoTenantDb,
  PRINCIPAL_A1,
  PRINCIPAL_A2,
  TENANT_A,
} from './testing/two-tenant.fixture';

@Controller('probe')
class ProbeController {
  @Public()
  @Get('public')
  open() {
    return { ok: true };
  }

  @Get('work')
  work() {
    return { ok: true };
  }
}

function boundaryDb() {
  const db = makeTwoTenantDb();
  Object.assign(db.prisma, {
    profiles: { findUnique: jest.fn(async () => null) },
    tenant_restrictions: { findMany: jest.fn(async () => []) },
    entitlement_suspensions: { findMany: jest.fn(async () => []) },
    tenant_cancellations: { findFirst: jest.fn(async () => null) },
  });
  return db;
}

/** One serverless "instance": its own guard instances (own fence), shared DB. */
async function instance(
  prisma: unknown,
  cache: { isAvailable: () => boolean; del: jest.Mock },
) {
  const moduleRef = await Test.createTestingModule({
    controllers: [ProbeController],
    providers: [
      { provide: PrismaService, useValue: prisma },
      { provide: CacheService, useValue: cache },
      {
        provide: AuthorityGenerationService,
        useFactory: () => new AuthorityGenerationService(prisma as never),
      },
      { provide: APP_GUARD, useClass: AuthorityGenerationGuard },
      { provide: APP_GUARD, useClass: LifecycleBoundaryGuard },
    ],
  }).compile();
  const app: INestApplication = moduleRef.createNestApplication();
  // Stands in for the principal-resolving layer (BffIntakeGate / strategy):
  // the test header names the already-verified principal.
  app.use((req: any, _res: unknown, next: () => void) => {
    const sub = req.headers['x-test-principal'];
    if (typeof sub === 'string')
      req.user = { sub, tenant_id: TENANT_A, tenant_lifecycle: 'active' };
    next();
  });
  await app.init();
  return app;
}

const cacheMock = () => ({
  isAvailable: () => true,
  del: jest.fn(async () => undefined),
});

describe('FR-003 authority generation on the wired boundary', () => {
  const apps: INestApplication[] = [];
  afterEach(async () => {
    while (apps.length) await apps.pop()!.close();
  });

  it('AppModule registers both guards as APP_GUARDs after the principal-resolving guards', () => {
    const forRoot = jest
      .spyOn(ConfigModule, 'forRoot')
      .mockReturnValue(Promise.resolve({ module: ConfigModule }) as never);
    const { AppModule } =
      jest.requireActual<typeof import('../app.module')>('../app.module');
    forRoot.mockRestore();
    const guards = (
      Reflect.getMetadata('providers', AppModule) as Array<{
        provide?: unknown;
        useClass?: unknown;
      }>
    )
      .filter((p) => p.provide === APP_GUARD)
      .map((p) => p.useClass);
    const mfa = guards.indexOf(MfaPolicyGuard);
    const generation = guards.indexOf(AuthorityGenerationGuard);
    const boundary = guards.indexOf(LifecycleBoundaryGuard);
    expect(mfa).toBeGreaterThanOrEqual(0);
    expect(generation).toBeGreaterThan(mfa);
    expect(boundary).toBeGreaterThan(generation);
  });

  it('public and unauthenticated routes pass through unchanged and read no generation', async () => {
    const db = boundaryDb();
    const app = await instance(db.prisma, cacheMock());
    apps.push(app);
    await request(app.getHttpServer()).get('/probe/public').expect(200);
    await request(app.getHttpServer()).get('/probe/work').expect(200);
    expect(db.prisma.authority_generations.findMany).not.toHaveBeenCalled();
  });

  it('revoke on instance A; warm instance B denies the next protected request (no TTL window)', async () => {
    const db = boundaryDb();
    const cacheB = cacheMock();
    const b = await instance(db.prisma, cacheB);
    apps.push(b);
    const server = b.getHttpServer();

    await request(server)
      .get('/probe/work')
      .set('x-test-principal', PRINCIPAL_A1)
      .expect(200);
    await request(server)
      .get('/probe/work')
      .set('x-test-principal', PRINCIPAL_A1)
      .expect(200);

    // Instance A commits a role narrowing for PRINCIPAL_A1 with its bump.
    await db.prisma.$transaction((tx: any) =>
      bumpPrincipalAuthority(tx, {
        tenantId: TENANT_A,
        principalId: PRINCIPAL_A1,
        reason: 'ROLE',
        actorUserId: ADMIN_A,
      }),
    );

    const denied = await request(server)
      .get('/probe/work')
      .set('x-test-principal', PRINCIPAL_A1);
    expect(denied.status).toBe(403);
    expect(JSON.stringify(denied.body)).toContain('AUTHORITY.GENERATION.STALE');

    // Other principals of the tenant are unaffected by a principal bump.
    await request(server)
      .get('/probe/work')
      .set('x-test-principal', PRINCIPAL_A2)
      .expect(200);
    // The retry is evaluated against the refreshed committed generation.
    await request(server)
      .get('/probe/work')
      .set('x-test-principal', PRINCIPAL_A1)
      .expect(200);
    expect(
      db.audits.some((a) => a.action === 'AUTHORITY_GENERATION_BUMP'),
    ).toBe(true);
  });

  it('a tenant-wide bump (subscription change) denies every principal once and drops the subscription cache', async () => {
    const db = boundaryDb();
    const cacheB = cacheMock();
    const b = await instance(db.prisma, cacheB);
    apps.push(b);
    const server = b.getHttpServer();
    await request(server)
      .get('/probe/work')
      .set('x-test-principal', PRINCIPAL_A1)
      .expect(200);
    await request(server)
      .get('/probe/work')
      .set('x-test-principal', PRINCIPAL_A2)
      .expect(200);
    cacheB.del.mockClear();

    await db.prisma.$transaction((tx: any) =>
      bumpTenantAuthority(tx, {
        tenantId: TENANT_A,
        reason: 'SUBSCRIPTION',
        actorUserId: ADMIN_A,
      }),
    );

    await request(server)
      .get('/probe/work')
      .set('x-test-principal', PRINCIPAL_A1)
      .expect(403);
    await request(server)
      .get('/probe/work')
      .set('x-test-principal', PRINCIPAL_A2)
      .expect(403);
    expect(cacheB.del).toHaveBeenCalledWith(`sub:status:${TENANT_A}`);
    await request(server)
      .get('/probe/work')
      .set('x-test-principal', PRINCIPAL_A1)
      .expect(200);
  });

  it('a generation read failure fails closed with 503, never "generation 0"', async () => {
    const db = boundaryDb();
    db.prisma.authority_generations.findMany.mockRejectedValueOnce(
      new Error('db down'),
    );
    const app = await instance(db.prisma, cacheMock());
    apps.push(app);
    const res = await request(app.getHttpServer())
      .get('/probe/work')
      .set('x-test-principal', PRINCIPAL_A1);
    expect(res.status).toBe(503);
  });

  it('a bump that returns no row aborts the revocation transaction (no unseen revocation)', async () => {
    const db = boundaryDb();
    const original = db.prisma.$queryRaw;
    db.prisma.$queryRaw = jest.fn(async () => []);
    await expect(
      db.prisma.$transaction((tx: any) =>
        bumpPrincipalAuthority(tx, {
          tenantId: TENANT_A,
          principalId: PRINCIPAL_A1,
          reason: 'ASSIGNMENT',
          actorUserId: ADMIN_A,
        }),
      ),
    ).rejects.toThrow('authority generation bump returned no row');
    db.prisma.$queryRaw = original;
    expect(db.audits).toHaveLength(0);
  });

  it('refuses a tenant-wide reason as a principal bump for untyped callers', async () => {
    const db = boundaryDb();
    await expect(
      bumpPrincipalAuthority(db.prisma, {
        tenantId: TENANT_A,
        principalId: PRINCIPAL_A1,
        reason: 'SUBSCRIPTION' as never,
        actorUserId: ADMIN_A,
      }),
    ).rejects.toThrow('tenant-wide');
  });
});
