/**
 * Feature 36 FR-010 / US-36.3 / US-36.1 (BP-SAAS-SUSPEND-001;
 * BP-SAAS-SUSPEND-AC-001, BP-BLUEPRINT-0091-R01-AC-001, -0091-R03-AC-001) on
 * the WIRED boundary:
 *
 * - an entitlement suspension stops ONLY its mapped catalogue operations;
 *   unmapped and unmarked routes keep working;
 * - suspending while a provider effect is in flight prohibits new effects, the
 *   in-flight effect becomes indeterminate (never cancelled or deleted) and
 *   only dispute, export, safety and reconciliation may continue, each still
 *   behind the retained-path policy and grant;
 * - a whole-tenant suspension (tenant flag) authenticates but stops every
 *   non-retained route with TENANT.SUSPENDED;
 * - the suspension's tenant-wide authority bump denies a warm instance at its
 *   next protected request.
 */
import { Controller, Get, INestApplication, Post } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { CacheService } from '../cache/cache.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthorityGenerationGuard } from './authority-generation.guard';
import { AuthorityGenerationService } from './authority-generation.service';
import { bumpTenantAuthority } from './authority-generation-bump.helper';
import {
  LifecycleBoundary,
  LifecycleBoundaryGuard,
} from './lifecycle-boundary.guard';
import {
  initiatedEffectMayContinue,
  markInitiatedEffectIndeterminate,
} from './lifecycle-boundary.helper';
import {
  DenyAllRetainedPathGrants,
  NoRetainedPathPolicy,
  RETAINED_PATH_GRANTS,
  RETAINED_PATH_POLICY,
  type RetainedPath,
} from './revocation-effect.helper';
import {
  ADMIN_A,
  makeTwoTenantDb,
  PRINCIPAL_A1,
  TENANT_A,
} from './testing/two-tenant.fixture';

@Controller('s')
class SuspendProbeController {
  @LifecycleBoundary('MESSAGE_SEND')
  @Post('send')
  send() {
    return { ok: true };
  }

  @LifecycleBoundary('ATTENDANCE_MARK')
  @Post('attendance')
  attendance() {
    return { ok: true };
  }

  @Get('unmarked')
  unmarked() {
    return { ok: true };
  }

  @LifecycleBoundary('MESSAGE_SEND', 'reconciliation')
  @Post('reconcile')
  reconcile() {
    return { ok: true };
  }

  @LifecycleBoundary('MESSAGE_SEND', 'billing_dispute')
  @Post('dispute')
  dispute() {
    return { ok: true };
  }
}

const suspensionRow = (mapped: string[]) => ({
  id: 'sus-1',
  state: 'in_force',
  effective_at: new Date(Date.now() - 60_000),
  lift_effective_at: null,
  mapped_operations: mapped,
});

function suspendedDb(mapped: string[] = ['MESSAGE_SEND']) {
  const db = makeTwoTenantDb();
  const effects: any[] = [];
  const deletes = jest.fn();
  Object.assign(db.prisma, {
    profiles: { findUnique: jest.fn(async () => null) },
    tenant_restrictions: { findMany: jest.fn(async () => []) },
    entitlement_suspensions: {
      findMany: jest.fn(async () => [suspensionRow(mapped)]),
    },
    tenant_cancellations: { findFirst: jest.fn(async () => null) },
    lifecycle_indeterminate_effects: {
      findFirst: jest.fn(
        async ({ where }) =>
          effects.find(
            (e) =>
              e.tenant_id === where.tenant_id &&
              e.effect_ref === where.effect_ref,
          ) ?? null,
      ),
      findFirstOrThrow: jest.fn(async ({ where }) =>
        effects.find((e) => e.effect_ref === where.effect_ref),
      ),
      create: jest.fn(async ({ data }) => {
        const row = { id: `eff-${effects.length + 1}`, ...data };
        effects.push(row);
        return { id: row.id };
      }),
      delete: deletes,
      deleteMany: deletes,
    },
  });
  return { ...db, effects, deletes };
}

async function app(
  prisma: unknown,
  lifecycle: 'active' | 'suspended',
  ports: { policy?: unknown; grants?: unknown } = {},
) {
  const moduleRef = await Test.createTestingModule({
    controllers: [SuspendProbeController],
    providers: [
      { provide: PrismaService, useValue: prisma },
      {
        provide: CacheService,
        useValue: { isAvailable: () => false, del: jest.fn() },
      },
      {
        provide: AuthorityGenerationService,
        useFactory: () => new AuthorityGenerationService(prisma as never),
      },
      {
        provide: RETAINED_PATH_POLICY,
        useValue: ports.policy ?? new NoRetainedPathPolicy(),
      },
      {
        provide: RETAINED_PATH_GRANTS,
        useValue: ports.grants ?? new DenyAllRetainedPathGrants(),
      },
      { provide: APP_GUARD, useClass: AuthorityGenerationGuard },
      { provide: APP_GUARD, useClass: LifecycleBoundaryGuard },
    ],
  }).compile();
  const nest: INestApplication = moduleRef.createNestApplication();
  nest.use((req: any, _res: unknown, next: () => void) => {
    req.user = {
      sub: PRINCIPAL_A1,
      tenant_id: TENANT_A,
      tenant_lifecycle: lifecycle,
    };
    next();
  });
  await nest.init();
  return nest;
}

const policyFor = (paths: RetainedPath[]) => ({
  activePolicy: jest.fn(async (_t: string, path: RetainedPath) =>
    paths.includes(path)
      ? {
          policy_ref: `pol-${path}`,
          purpose: path,
          retain_until: new Date(Date.now() + 86_400_000),
        }
      : null,
  ),
});
const grantAll = () => ({ isGranted: jest.fn(async () => true) });

describe('FR-010 suspension during an initiated provider effect, on the wired boundary', () => {
  const apps: INestApplication[] = [];
  afterEach(async () => {
    while (apps.length) await apps.pop()!.close();
  });

  it('BP-SAAS-SUSPEND-001 FR-010: stops only the mapped operation; unmapped and unmarked routes continue', async () => {
    const db = suspendedDb(['MESSAGE_SEND']);
    const nest = await app(db.prisma, 'active');
    apps.push(nest);
    const server = nest.getHttpServer();
    const denied = await request(server).post('/s/send');
    expect(denied.status).toBe(403);
    expect(JSON.stringify(denied.body)).toContain(
      'ENTITLEMENT.OPERATION.SUSPENDED',
    );
    await request(server).post('/s/attendance').expect(201);
    await request(server).get('/s/unmarked').expect(200);
    expect(
      db.audits.filter((a) => a.action === 'LIFECYCLE_BOUNDARY_DENIED'),
    ).toHaveLength(1);
  });

  it('BP-SAAS-SUSPEND-001 FR-010: in flight: new effect denied, initiated effect held indeterminate, only least-privilege continuations run', async () => {
    const db = suspendedDb(['MESSAGE_SEND']);
    // The provider effect was initiated before the suspension took effect.
    const marker = await markInitiatedEffectIndeterminate(db.prisma, {
      tenantId: TENANT_A,
      boundary: 'suspension',
      boundaryId: 'sus-1',
      effectRef: 'provider-msg-42',
      effectClass: 'message_send',
    });
    const again = await markInitiatedEffectIndeterminate(db.prisma, {
      tenantId: TENANT_A,
      boundary: 'suspension',
      boundaryId: 'sus-1',
      effectRef: 'provider-msg-42',
      effectClass: 'message_send',
    });
    expect(again.markerId).toBe(marker.markerId);
    expect(db.effects).toEqual([
      expect.objectContaining({
        state: 'indeterminate',
        effect_ref: 'provider-msg-42',
      }),
    ]);
    expect(initiatedEffectMayContinue('reconciliation')).toBe(true);
    expect(initiatedEffectMayContinue('billing_dispute')).toBe(true);
    expect(initiatedEffectMayContinue('recovery')).toBe(false);

    const nest = await app(db.prisma, 'active', {
      policy: policyFor(['RECONCILIATION', 'DISPUTE_CORRECTION']),
      grants: grantAll(),
    });
    apps.push(nest);
    const server = nest.getHttpServer();
    await request(server).post('/s/send').expect(403);
    await request(server).post('/s/reconcile').expect(201);
    await request(server).post('/s/dispute').expect(201);
    expect(
      db.audits.filter((a) => a.action === 'LIFECYCLE_RETAINED_PATH_USED'),
    ).toHaveLength(2);
    expect(db.deletes).not.toHaveBeenCalled();
  });

  it('BP-SAAS-SUSPEND-001 FR-010: continuations stay closed under the shipped deny-by-default policy', async () => {
    const db = suspendedDb(['MESSAGE_SEND']);
    const nest = await app(db.prisma, 'active');
    apps.push(nest);
    await request(nest.getHttpServer()).post('/s/reconcile').expect(403);
    await request(nest.getHttpServer()).post('/s/dispute').expect(403);
  });

  it('BP-SAAS-SUSPEND-001 FR-010: a whole-tenant suspension authenticates but stops every non-retained route', async () => {
    const db = suspendedDb([]);
    const nest = await app(db.prisma, 'suspended');
    apps.push(nest);
    const res = await request(nest.getHttpServer()).get('/s/unmarked');
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).toContain('TENANT.SUSPENDED');
    await request(nest.getHttpServer()).post('/s/attendance').expect(403);
  });

  it('BP-SAAS-SUSPEND-001 FR-010: the suspension bump (tenant-wide) denies a warm instance at its next request', async () => {
    const db = suspendedDb([]);
    const nest = await app(db.prisma, 'active');
    apps.push(nest);
    const server = nest.getHttpServer();
    await request(server).post('/s/attendance').expect(201);
    await db.prisma.$transaction((tx: any) =>
      bumpTenantAuthority(tx, {
        tenantId: TENANT_A,
        reason: 'SUBSCRIPTION',
        actorUserId: ADMIN_A,
      }),
    );
    const res = await request(server).post('/s/attendance');
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).toContain('AUTHORITY.GENERATION.STALE');
  });
});
