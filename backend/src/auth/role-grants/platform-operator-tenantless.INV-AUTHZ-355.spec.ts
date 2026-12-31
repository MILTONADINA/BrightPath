import { createHmac } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { OpsSignalsController } from '../../cohort-profiles/ops-signals.controller';
import { OpsSignalsService } from '../../cohort-profiles/ops-signals.service';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { COHORT_PROFILE_CAPABILITY_GRANTS } from '../../cohort-profiles/cohort-profiles-capability.port';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { SubscriptionCacheService } from '../../subscriptions/subscription-cache.service';
import { ActivationOffersService } from '../../tenancy-lifecycle/activation-offers.service';
import { SubscriptionActivationService } from '../../tenancy-lifecycle/subscription-activation.service';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
} from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { TenantSubscriptionTermsController } from '../../tenancy-lifecycle/tenant-subscription-terms.controller';
import { TenantTrialService } from '../../tenancy-lifecycle/tenant-trial.service';
import { RolesGuard } from '../roles.guard';
import { SupabaseStrategy } from '../supabase.strategy';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.token';
import {
  RoleGrantCohortProfilesGrants,
  RoleGrantTenancyLifecycleGrants,
} from './role-grant-module-adapters';
import { RoleGrantResolver } from './role-grant.resolver';
import { table } from './role-grants.spec-helper';

// The portal channel is the only one a tenant-less operator can step up on; the
// intake marker is stood in, as fr-009-elevation-enforced-on-routes does. Like
// the real marker it is false until a principal exists, so authentication runs.
jest.mock('../bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../bff-request-intake.guard'),
  hasValidatedBffPrincipal: (req: {
    user?: unknown;
    headers?: Record<string, unknown>;
  }) => req.user !== undefined && req.headers?.['x-test-portal'] === '1',
}));
// The support session lookup is stood in; the strategy, the identity it builds
// and every refusal under test are the real ones.
jest.mock('../impersonation-context.helper', () => ({
  ...jest.requireActual<object>('../impersonation-context.helper'),
  resolveEffectiveImpersonation: () =>
    Promise.resolve({
      sessionId: 'support-session-1',
      tenantId: '0a000000-0000-4000-8000-00000000000a',
      effectiveUserId: '10000000-0000-4000-8000-000000000042',
      email: 'target@example.test',
    }),
}));

const SECRET = 'operator-tenantless-test-secret';
const PROVIDER = 'https://tenantless-test.supabase.co';
const SCHOOL_TENANT = '0a000000-0000-4000-8000-00000000000a';
const OTHER_TENANT = '0b000000-0000-4000-8000-00000000000b';
/** A tenant-less principal with a live operator grant and no role row. */
const OPERATOR = '10000000-0000-4000-8000-000000000041';
/** A school account holding the same live PLATFORM grant. */
const SCHOOL_GRANTEE = '10000000-0000-4000-8000-000000000042';
const SESSION = '70000000-0000-4000-8000-000000000001';

const token = (sub: string) => {
  const part = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({
    sub,
    role: 'authenticated',
    aud: 'authenticated',
    iss: `${PROVIDER}/auth/v1`,
    session_id: SESSION,
    iat: now,
    exp: now + 300,
  })}`;
  return `${body}.${createHmac('sha256', SECRET).update(body).digest('base64url')}`;
};

function world() {
  const people = [
    [OPERATOR, null],
    [SCHOOL_GRANTEE, SCHOOL_TENANT],
  ] as const;
  const models = {
    profiles: table(
      people.map(([id, tenant_id]) => ({
        id,
        tenant_id,
        organization_id: null,
        school_id: null,
        status: 'active',
        archived_at: null,
        updated_at: null,
        must_change_password: false,
      })),
      [],
    ),
    public_users: table(
      people.map(([id, tenant_id]) => ({
        id,
        tenant_id,
        status: 'active',
        deleted_at: null,
      })),
      [],
    ),
    access_grants: table(
      people.map(([principal_id]) => ({
        id: `grant-${principal_id}`,
        principal_id,
        tenant_id: null,
        organization_id: null,
        scope_kind: 'PLATFORM',
        role: 'platform_operator',
        status: 'ACTIVE',
        effective_from: new Date('2020-01-01T00:00:00.000Z'),
        effective_to: null,
      })),
      [],
    ),
    platform_grant_revocations: table([], []),
    access_grant_revocations: table([], []),
    user_roles: table([], []),
    tenants: table(
      [SCHOOL_TENANT, OTHER_TENANT].map((id) => ({
        id,
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      })),
      [],
    ),
    tenant_lifecycle_transitions: table([], []),
    tenant_security_settings: table([], []),
    user_sessions: table([], []),
    organizations: table([], []),
    schools: table([], []),
    $queryRaw: jest.fn(() => Promise.resolve([])),
  };
  return asPrisma(models);
}

/** The ceremony session of the portal request, elevated for every purpose. */
const ceremonies = {
  context: {
    policy: {
      sessionHandle: (req: {
        user?: { userId?: string; tenant_id?: string | null };
      }) => `${req.user?.userId ?? ''}|${req.user?.tenant_id ?? ''}`,
    },
    store: {
      load: (handle: string) => {
        const [userId, tenantId] = handle.split('|');
        return Promise.resolve({
          binding: {
            userId,
            tenantId: tenantId || null,
            sessionId: SESSION,
            generation: 1,
          },
        });
      },
    },
    crypto: { digestHandle: () => 'digest' },
  },
  purposeElevation: { isElevated: () => Promise.resolve(true) },
};

const activate = jest.fn().mockResolvedValue({});
const listForActivation = jest.fn().mockResolvedValue({ data: [] });
const readJourney = jest.fn().mockResolvedValue({});
const BASE = `/platform/tenants/${OTHER_TENANT}`;

const ROUTES = [
  {
    name: 'activate a subscription',
    method: 'post' as const,
    path: `${BASE}/subscriptions`,
    service: activate,
  },
  {
    name: 'read the activation offers',
    method: 'get' as const,
    path: `${BASE}/activation-offers`,
    service: listForActivation,
  },
  {
    name: 'read the operational signals of a journey',
    method: 'get' as const,
    path: '/ops/signals/attendance',
    service: readJourney,
  },
];

describe('INV-AUTHZ-355 a platform grant admits only a tenant-less principal', () => {
  let app: INestApplication;
  const saved = {
    SUPABASE_JWT_SECRET: process.env.SUPABASE_JWT_SECRET,
    SUPABASE_URL: process.env.SUPABASE_URL,
    AUTH_JWKS_VALIDATION: process.env.AUTH_JWKS_VALIDATION,
  };

  beforeAll(async () => {
    process.env.SUPABASE_JWT_SECRET = SECRET;
    process.env.SUPABASE_URL = PROVIDER;
    // The named non-release opt-in that admits a shared-secret test token.
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        PassportModule.register({ defaultStrategy: 'jwt' }),
      ],
      controllers: [TenantSubscriptionTermsController, OpsSignalsController],
      providers: [
        SupabaseStrategy,
        RolesGuard,
        { provide: PrismaService, useValue: world() },
        { provide: WEB_CEREMONIES_RUNTIME, useValue: ceremonies },
        RoleGrantResolver,
        RoleGrantTenancyLifecycleGrants,
        {
          provide: TENANCY_LIFECYCLE_GRANTS,
          useExisting: RoleGrantTenancyLifecycleGrants,
        },
        {
          provide: TENANCY_LIFECYCLE_STEP_UP,
          useValue: { hasFreshElevation: () => Promise.resolve(true) },
        },
        TenancyLifecycleAuthority,
        RoleGrantCohortProfilesGrants,
        {
          provide: COHORT_PROFILE_CAPABILITY_GRANTS,
          useExisting: RoleGrantCohortProfilesGrants,
        },
        CohortProfilesAccessService,
        { provide: OpsSignalsService, useValue: { readJourney } },
        { provide: SubscriptionActivationService, useValue: { activate } },
        { provide: ActivationOffersService, useValue: { listForActivation } },
        { provide: TenantTrialService, useValue: {} },
        {
          provide: SubscriptionCacheService,
          useValue: { invalidateTenantCache: () => Promise.resolve() },
        },
        { provide: 'APP_FILTER', useClass: HttpExceptionFilter },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
  });
  afterAll(async () => {
    await app.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  beforeEach(() => jest.clearAllMocks());

  const send = (route: (typeof ROUTES)[number], sub: string) =>
    request(app.getHttpServer())
      [route.method](route.path)
      .set('Authorization', `Bearer ${token(sub)}`)
      .set('x-test-portal', '1');

  describe.each(ROUTES)('$name', (route) => {
    it('admits the tenant-less operator, who holds no role row', async () => {
      const res = await send(route, OPERATOR);
      expect(res.status).toBeLessThan(300);
      expect(route.service).toHaveBeenCalledTimes(1);
    });

    it('refuses a school account holding the same live platform grant', async () => {
      const res = await send(route, SCHOOL_GRANTEE);
      expect(res.status).toBe(403);
      expect(route.service).not.toHaveBeenCalled();
    });

    it('refuses an impersonated session before any grant decision', async () => {
      const decided = jest.spyOn(
        RoleGrantResolver.prototype,
        'holdsOnPlatform',
      );
      const res = await send(route, OPERATOR).set(
        'x-impersonation-token',
        'impersonation-token',
      );
      expect(res.status).toBe(403);
      expect(decided).not.toHaveBeenCalled();
      expect(route.service).not.toHaveBeenCalled();

      // The same spy does see the request once the header is gone.
      await send(route, OPERATOR);
      expect(decided).toHaveBeenCalledTimes(1);
      decided.mockRestore();
    });
  });
});
