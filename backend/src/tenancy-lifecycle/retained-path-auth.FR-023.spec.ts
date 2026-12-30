/**
 * Feature 36 FR-023 / US-36.3 (BP-TENANT-RESTRICT-001; BP-TENANT-RESTRICT-AC-001,
 * BP-BLUEPRINT-0092-R01-AC-001) and FR-004 (retained paths least-privilege):
 *
 * - a restricted or suspended tenant now AUTHENTICATES carrying its lifecycle
 *   state, so the retained paths are reachable at all; a decommissioned,
 *   cancelled, terminated or missing tenant still fails closed;
 * - on the WIRED boundary (global LifecycleBoundaryGuard in a real Nest app)
 *   every unmarked or dependent route is denied and audited, and a retained
 *   route is admitted only when RETAINED_PATH_POLICY and the separate
 *   RETAINED_PATH_GRANTS both authorize it. The shipped defaults deny.
 */
import {
  Controller,
  Get,
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { assertTenantActive } from '../auth/tenant-active.guard';
import { Public } from '../auth/public.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  LifecycleBoundary,
  LifecycleBoundaryGuard,
} from './lifecycle-boundary.guard';
import { RETAINED_CLASS_TO_CATALOGUE } from './lifecycle-boundary.helper';
import {
  DenyAllRetainedPathGrants,
  NoRetainedPathPolicy,
  RETAINED_PATH_GRANTS,
  RETAINED_PATH_POLICY,
  type RetainedPath,
} from './revocation-effect.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = 'aaaa0001-0000-4000-8000-000000000001';

@Controller('r')
class RetainedProbeController {
  @Public()
  @Get('public')
  open() {
    return { ok: true };
  }

  @Get('unmarked')
  unmarked() {
    return { ok: true };
  }

  @LifecycleBoundary('ATTENDANCE_MARK')
  @Get('dependent')
  dependent() {
    return { ok: true };
  }

  @LifecycleBoundary('DATA_EXPORT', 'export')
  @Get('export')
  exportData() {
    return { ok: true };
  }

  @LifecycleBoundary('SECURITY_SIGN_OUT', 'security')
  @Get('security')
  security() {
    return { ok: true };
  }
}

function db(restrictions: unknown[] = []) {
  const audits: any[] = [];
  const prisma: any = {
    tenants: {
      findUnique: jest.fn(async () => ({ status: 'active', is_active: true })),
    },
    profiles: { findUnique: jest.fn(async () => null) },
    tenant_restrictions: { findMany: jest.fn(async () => restrictions) },
    entitlement_suspensions: { findMany: jest.fn(async () => []) },
    tenant_cancellations: { findFirst: jest.fn(async () => null) },
    audit_logs: {
      create: jest.fn(async ({ data }) => (audits.push(data), data)),
    },
  };
  return { prisma, audits };
}

const approvedPolicy = (
  paths: RetainedPath[],
  until = new Date(Date.now() + 86_400_000),
) => ({
  activePolicy: jest.fn(async (_tenant: string, path: RetainedPath) =>
    paths.includes(path)
      ? { policy_ref: `pol-${path}`, purpose: path, retain_until: until }
      : null,
  ),
});
const grantAll = () => ({ isGranted: jest.fn(async () => true) });

async function app(
  prisma: unknown,
  lifecycle: string | undefined,
  ports: { policy?: unknown; grants?: unknown } = {},
  tenantId: string | null = TENANT,
) {
  const moduleRef = await Test.createTestingModule({
    controllers: [RetainedProbeController],
    providers: [
      { provide: PrismaService, useValue: prisma },
      {
        provide: RETAINED_PATH_POLICY,
        useValue: ports.policy ?? new NoRetainedPathPolicy(),
      },
      {
        provide: RETAINED_PATH_GRANTS,
        useValue: ports.grants ?? new DenyAllRetainedPathGrants(),
      },
      { provide: APP_GUARD, useClass: LifecycleBoundaryGuard },
    ],
  }).compile();
  const nest: INestApplication = moduleRef.createNestApplication();
  nest.use((req: any, _res: unknown, next: () => void) => {
    if (req.headers['x-test-principal']) {
      req.user = {
        sub: ACTOR,
        tenant_id: tenantId,
        tenant_lifecycle: lifecycle,
      };
    }
    next();
  });
  await nest.init();
  return nest;
}

describe('FR-023 retained paths are reachable, least-privilege and audited', () => {
  const apps: INestApplication[] = [];
  afterEach(async () => {
    while (apps.length) await apps.pop()!.close();
  });
  const get = async (nest: INestApplication, path: string) =>
    request(nest.getHttpServer()).get(path).set('x-test-principal', '1');

  describe('authentication carries the lifecycle state', () => {
    const tenants = (row: unknown) =>
      ({ tenants: { findUnique: jest.fn(async () => row) } }) as any;

    it.each(['restricted', 'suspended'])(
      'a %s tenant authenticates with its state',
      async (status) => {
        await expect(
          assertTenantActive(tenants({ status, is_active: false }), TENANT),
        ).resolves.toEqual({
          tenantId: TENANT,
          lifecycle: status,
        });
      },
    );

    it.each(['decommissioned', 'cancelled', 'terminated'])(
      'a %s tenant still fails closed',
      async (status) => {
        await expect(
          assertTenantActive(tenants({ status, is_active: true }), TENANT),
        ).rejects.toBeInstanceOf(UnauthorizedException);
      },
    );

    it('a missing tenant row or an inactive flag on another status fails closed', async () => {
      await expect(
        assertTenantActive(tenants(null), TENANT),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(
        assertTenantActive(
          tenants({ status: 'active', is_active: false }),
          TENANT,
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('an active tenant is active and a tenantless principal is unaffected', async () => {
      await expect(
        assertTenantActive(
          tenants({ status: 'active', is_active: true }),
          TENANT,
        ),
      ).resolves.toEqual({
        tenantId: TENANT,
        lifecycle: 'active',
      });
      await expect(
        assertTenantActive(tenants(null), null),
      ).resolves.toBeUndefined();
    });
  });

  describe('restricted tenant on the wired boundary', () => {
    it('public routes pass; unmarked and dependent routes are denied with TENANT.RESTRICTED and audited', async () => {
      const { prisma, audits } = db();
      const nest = await app(prisma, 'restricted');
      apps.push(nest);
      await request(nest.getHttpServer()).get('/r/public').expect(200);
      for (const path of ['/r/unmarked', '/r/dependent']) {
        const res = await get(nest, path);
        expect(res.status).toBe(403);
        expect(JSON.stringify(res.body)).toContain('TENANT.RESTRICTED');
      }
      expect(audits.map((a) => a.action)).toEqual([
        'LIFECYCLE_BOUNDARY_DENIED',
        'LIFECYCLE_BOUNDARY_DENIED',
      ]);
      expect(audits[0].changes).toEqual({ operation_id: 'UNCLASSIFIED_ROUTE' });
      expect(JSON.stringify(audits)).not.toContain('x-test-principal');
    });

    it('a retained route is refused under the shipped deny-by-default policy and grants', async () => {
      const { prisma, audits } = db();
      const nest = await app(prisma, 'restricted');
      apps.push(nest);
      expect((await get(nest, '/r/export')).status).toBe(403);
      expect(audits[0]).toMatchObject({ action: 'LIFECYCLE_BOUNDARY_DENIED' });
    });

    it('a retained route needs BOTH an approved policy and a separate grant, and its use is audited', async () => {
      const policyOnly = await app(db().prisma, 'restricted', {
        policy: approvedPolicy(['LEGAL_RIGHTS']),
      });
      apps.push(policyOnly);
      expect((await get(policyOnly, '/r/export')).status).toBe(403);

      const grantOnly = await app(db().prisma, 'restricted', {
        grants: grantAll(),
      });
      apps.push(grantOnly);
      expect((await get(grantOnly, '/r/export')).status).toBe(403);

      const both = db();
      const admitted = await app(both.prisma, 'restricted', {
        policy: approvedPolicy(['LEGAL_RIGHTS']),
        grants: grantAll(),
      });
      apps.push(admitted);
      expect((await get(admitted, '/r/export')).status).toBe(200);
      expect(both.audits).toEqual([
        expect.objectContaining({
          action: 'LIFECYCLE_RETAINED_PATH_USED',
          changes: { operation_id: 'DATA_EXPORT' },
        }),
      ]);
      // Least privilege: the retained grant opens nothing else.
      expect((await get(admitted, '/r/dependent')).status).toBe(403);
    });

    it('an expired policy is a refusal', async () => {
      const nest = await app(db().prisma, 'restricted', {
        policy: approvedPolicy(['LEGAL_RIGHTS'], new Date(Date.now() - 1000)),
        grants: grantAll(),
      });
      apps.push(nest);
      expect((await get(nest, '/r/export')).status).toBe(403);
    });

    it('the security class has no catalogue entry yet and stays refused even with policy and grant', async () => {
      expect(RETAINED_CLASS_TO_CATALOGUE.security).toBeNull();
      const all = Object.values(RETAINED_CLASS_TO_CATALOGUE).filter(
        Boolean,
      ) as RetainedPath[];
      const nest = await app(db().prisma, 'restricted', {
        policy: approvedPolicy(all),
        grants: grantAll(),
      });
      apps.push(nest);
      expect((await get(nest, '/r/security')).status).toBe(403);
    });

    it('a failing policy port is a refusal (fail closed)', async () => {
      const nest = await app(db().prisma, 'restricted', {
        policy: {
          activePolicy: jest.fn(async () => Promise.reject(new Error('down'))),
        },
        grants: grantAll(),
      });
      apps.push(nest);
      expect((await get(nest, '/r/export')).status).toBe(403);
    });
  });

  describe('restriction rows and the active tenant', () => {
    it('an in-force restriction row stops unmarked routes even when the tenant flag is active', async () => {
      const row = {
        id: 'r1',
        state: 'in_force',
        effective_at: new Date(Date.now() - 60_000),
        lift_effective_at: null,
      };
      const nest = await app(db([row]).prisma, 'active');
      apps.push(nest);
      expect((await get(nest, '/r/unmarked')).status).toBe(403);
    });

    it('a lifted restriction no longer stops anything (lift is its own transition)', async () => {
      const row = {
        id: 'r1',
        state: 'lifted',
        effective_at: new Date(Date.now() - 120_000),
        lift_effective_at: new Date(Date.now() - 60_000),
      };
      const nest = await app(db([row]).prisma, 'active');
      apps.push(nest);
      expect((await get(nest, '/r/unmarked')).status).toBe(200);
      expect((await get(nest, '/r/dependent')).status).toBe(200);
    });

    it('an active tenant and a tenantless platform principal pass through unchanged', async () => {
      const { prisma, audits } = db();
      const active = await app(prisma, 'active');
      apps.push(active);
      expect((await get(active, '/r/dependent')).status).toBe(200);
      const platform = await app(prisma, undefined, {}, null);
      apps.push(platform);
      expect((await get(platform, '/r/unmarked')).status).toBe(200);
      expect(audits).toHaveLength(0);
    });

    it('when authentication attached no lifecycle state, the tenant flag is re-read (fail closed)', async () => {
      const { prisma } = db();
      prisma.tenants.findUnique.mockResolvedValue({
        status: 'suspended',
        is_active: false,
      });
      const nest = await app(prisma, undefined);
      apps.push(nest);
      const res = await get(nest, '/r/unmarked');
      expect(res.status).toBe(403);
      expect(JSON.stringify(res.body)).toContain('TENANT.SUSPENDED');
    });
  });
});
