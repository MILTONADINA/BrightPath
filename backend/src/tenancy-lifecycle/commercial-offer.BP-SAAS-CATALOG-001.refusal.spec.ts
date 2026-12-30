/**
 * BP-SAAS-CATALOG-001 (feature 36 FR-008/FR-009, Release Status "List C:
 * disabled, Post-launch") - the exact refusal of
 * GET /api/v1/platform/commercial-offers through the real RolesGuard, the
 * real TenancyLifecycleAuthority, the real role-grant lifecycle adapter and
 * the real HttpExceptionFilter.
 *
 * Principals mirror the local staging seed (deploy/selfhost/seed/
 * synthetic-seed.sql): the platform operator is tenant-less with one global
 * `platform_admin` user_roles row; the school administrator has an `admin` row
 * in its tenant. The operator here holds a live stored grant but its session
 * carries no second factor, so the stored-grant door (feature 36 first-school
 * ruling 1, see commercial-offer.stored-operator.admission.spec.ts) stays shut.
 *
 * Recorded staging answer this pins (backend log, 2026-11-27 05:51 UTC):
 * operator -> 403 errorCode LIFECYCLE.OPERATION.NOT_GRANTED; the RolesGuard
 * ROLE_INSUFFICIENT line on the same route was the school administrator.
 */
import { INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SupabaseStrategy } from '../auth/supabase.strategy';
import { RolesGuard } from '../auth/roles.guard';
import {
  liveOperatorGrantReads,
  tenantlessProfileReads,
} from '../auth/live-operator.spec-helper';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../auth/role-grants/role-grant.resolver';
import { CommercialOfferController } from './commercial-offer.controller';
import { CommercialOfferService } from './commercial-offer.service';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
  UnverifiedTenancyLifecycleStepUp,
} from './tenancy-lifecycle-authority.port';

const REQ = 'BP-SAAS-CATALOG-001';
const ROUTE = '/api/v1/platform/commercial-offers';
const TENANT = '5e1f0001-0000-4000-8000-000000000001';
const OPERATOR = '5e1f000d-0000-4000-8000-000000000001';
const ADMIN = '5e1f000d-0000-4000-8000-000000000002';
const NO_ROLE = '5e1f000d-0000-4000-8000-000000000003';

/** Live rows RolesGuard's one request snapshot reads, per seeded principal. */
const PRINCIPALS: Record<
  string,
  { tenant: string | null; role: string | null }
> = {
  [OPERATOR]: { tenant: null, role: 'platform_admin' },
  [ADMIN]: { tenant: TENANT, role: 'admin' },
  [NO_ROLE]: { tenant: TENANT, role: null },
};

function snapshotPrisma() {
  const who = (id: string) => PRINCIPALS[id];
  return {
    profiles: {
      // INV-AUTHZ-350: the operator row counts because its grant is live.
      findMany: tenantlessProfileReads().findMany,
      findUnique: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve({
          tenant_id: who(where.id).tenant,
          organization_id: null,
          status: 'active',
          updated_at: null,
          must_change_password: false,
        }),
      ),
    },
    user_roles: {
      findMany: jest.fn(({ where }: { where: { user_id: string } }) => {
        const p = who(where.user_id);
        return Promise.resolve(
          p.role === null
            ? []
            : [{ role: p.role, tenant_id: p.tenant, organization_id: null }],
        );
      }),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      }),
    },
    public_users: {
      findFirst: jest.fn(({ where }: { where: { id?: string } }) =>
        Promise.resolve({
          status: 'active',
          deleted_at: null,
          tenant_id: where.id ? (who(where.id)?.tenant ?? null) : null,
        }),
      ),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue(null) },
    ...liveOperatorGrantReads(OPERATOR),
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_security_settings: {
      findUnique: jest.fn().mockResolvedValue({ require_mfa: false }),
    },
    user_sessions: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
}

/** The per-request correlation identity: present, equal, never a fixed value. */
function envelopeIds(error: {
  correlation_id?: unknown;
  request_id?: unknown;
}) {
  expect(typeof error.correlation_id).toBe('string');
  expect(error.request_id).toBe(error.correlation_id);
  return { correlation_id: error.correlation_id, request_id: error.request_id };
}

const offers = { listForOperator: jest.fn().mockResolvedValue({ items: [] }) };
/** The operator holds every platform-scope grant the resolver can answer. */
const resolver = { holdsOnPlatform: jest.fn().mockResolvedValue(true) };

async function build(authenticate: boolean): Promise<INestApplication> {
  const builder = Test.createTestingModule({
    imports: authenticate
      ? []
      : [
          ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
          PassportModule.register({ defaultStrategy: 'jwt' }),
        ],
    controllers: [CommercialOfferController],
    providers: [
      ...(authenticate ? [] : [SupabaseStrategy]),
      RolesGuard,
      { provide: PrismaService, useValue: snapshotPrisma() },
      { provide: RoleGrantResolver, useValue: resolver },
      RoleGrantTenancyLifecycleGrants,
      {
        provide: TENANCY_LIFECYCLE_GRANTS,
        useExisting: RoleGrantTenancyLifecycleGrants,
      },
      {
        provide: TENANCY_LIFECYCLE_STEP_UP,
        useClass: UnverifiedTenancyLifecycleStepUp,
      },
      TenancyLifecycleAuthority,
      { provide: CommercialOfferService, useValue: offers },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
    ],
  });
  if (authenticate) {
    // Authentication is not under test in (a)/(b): the verified subject is
    // published the way SupabaseStrategy does, from the x-test-subject header.
    builder.overrideGuard(SupabaseGuard).useValue({
      canActivate: (ctx: {
        switchToHttp(): { getRequest(): Record<string, unknown> };
      }) => {
        const req = ctx.switchToHttp().getRequest();
        const headers = req.headers as Record<string, string>;
        const sub = headers['x-test-subject'];
        req.user = { sub, userId: sub, tenant_id: PRINCIPALS[sub].tenant };
        return true;
      },
    });
  }
  const app = (await builder.compile()).createNestApplication();
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

describe(`${REQ} GET /platform/commercial-offers refusal (feature 36 FR-009, List C)`, () => {
  let app: INestApplication;
  const savedEnv = {
    SUPABASE_JWT_SECRET: process.env.SUPABASE_JWT_SECRET,
    SUPABASE_URL: process.env.SUPABASE_URL,
  };

  afterAll(() => {
    // (c) sets these for the real strategy; do not leak them to other suites.
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  it(`${REQ} (a): the operator, holding every platform grant, gets 403 LIFECYCLE.OPERATION.NOT_GRANTED and no offer is read`, async () => {
    app = await build(true);
    const res = await request(app.getHttpServer())
      .get(ROUTE)
      .set('x-test-subject', OPERATOR);
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.data).toBeNull();
    expect(res.body.error).toEqual({
      ...envelopeIds(res.body.error),
      code: 'LIFECYCLE.OPERATION.NOT_GRANTED',
      message: 'This lifecycle operation is not granted',
      message_key: 'error.lifecycle.operation.not_granted',
      envelope_version: 1,
      retryable: false,
      retryability: 'never',
      reconciliation: 'read_status_by_intent',
      client_transition: 'unavailable',
      details: { capability: 'saas.catalog.manage' },
      user_key: 'errors.lifecycle.operation.not_granted',
      next_action: 'CONTACT_ADMINISTRATOR',
    });
    expect(resolver.holdsOnPlatform).not.toHaveBeenCalled();
    expect(offers.listForOperator).not.toHaveBeenCalled();
  });

  it(`${REQ} (b): a school administrator (no platform role) is refused by RolesGuard with 403 before any grant read`, async () => {
    app = await build(true);
    const res = await request(app.getHttpServer())
      .get(ROUTE)
      .set('x-test-subject', ADMIN);
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    // INV-AUTHZ-048: a RolesGuard role refusal carries the registered
    // capability-refusal code, never the unregistered FORBIDDEN fallback.
    expect(res.body.error).toEqual({
      ...envelopeIds(res.body.error),
      code: 'OPERATION.NOT_PERMITTED',
      message: 'Insufficient permissions. Required: platform_admin',
      message_key: 'error.operation.not_permitted',
      next_action: 'REQUEST_ACCESS',
      user_key: 'errors.operation.not_permitted',
      envelope_version: 1,
      retryable: false,
      retryability: 'never',
      reconciliation: 'read_status_by_intent',
      client_transition: 'unavailable',
    });
    expect(JSON.stringify(res.body)).not.toContain('saas.catalog');
    expect(resolver.holdsOnPlatform).not.toHaveBeenCalled();
    expect(offers.listForOperator).not.toHaveBeenCalled();
  });

  it(`${REQ} (b2): a tenant user with no role row at all is refused by RolesGuard with 403 before any grant read`, async () => {
    app = await build(true);
    const res = await request(app.getHttpServer())
      .get(ROUTE)
      .set('x-test-subject', NO_ROLE);
    expect(res.status).toBe(403);
    // Same registered code as (b), with RolesGuard's own message.
    expect(res.body.error).toEqual({
      ...envelopeIds(res.body.error),
      code: 'OPERATION.NOT_PERMITTED',
      message: 'No roles assigned to this user',
      message_key: 'error.operation.not_permitted',
      next_action: 'REQUEST_ACCESS',
      user_key: 'errors.operation.not_permitted',
      envelope_version: 1,
      retryable: false,
      retryability: 'never',
      reconciliation: 'read_status_by_intent',
      client_transition: 'unavailable',
    });
    expect(JSON.stringify(res.body)).not.toContain('saas.catalog');
    expect(resolver.holdsOnPlatform).not.toHaveBeenCalled();
    expect(offers.listForOperator).not.toHaveBeenCalled();
  });

  it(`${REQ} (c): no credential is refused 401 AUTH.SESSION.REQUIRED by the real SupabaseGuard`, async () => {
    process.env.SUPABASE_JWT_SECRET = 'commercial-offer-refusal-test-secret';
    process.env.SUPABASE_URL = 'https://refusal-test.supabase.co';
    app = await build(false);
    const res = await request(app.getHttpServer()).get(ROUTE);
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toEqual({
      ...envelopeIds(res.body.error),
      code: 'AUTH.SESSION.REQUIRED',
      message: 'Unauthorized',
      message_key: 'error.auth.session.required',
      envelope_version: 1,
      retryable: false,
      retryability: 'after_user_action',
      reconciliation: 'replay_same_intent',
      client_transition: 'sign_in_again',
      user_key: 'errors.auth.session.required',
      next_action: 'CONTACT_ADMINISTRATOR',
    });
    expect(offers.listForOperator).not.toHaveBeenCalled();
  });
});
