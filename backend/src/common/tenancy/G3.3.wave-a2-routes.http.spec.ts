/**
 * INV-TENANCY-099, admitting case of wave a2 through the real route: the whole
 * application module with every global guard, the real controller, service and
 * named-approver check. The request carries a signed bearer token, so the
 * global guards evaluate the person; SupabaseGuard is stubbed for the session,
 * the search index is stubbed (it needs a server) and the store is in memory.
 * The holder has access_grants rows only: a school nomination and a live staff
 * role grant. Without either row the same request is refused.
 *
 * NODE_ENV is `test`, where the release guards only report. The entries are
 * DISABLED, so this proves the permission chain, not release admission.
 */
import { randomUUID } from 'node:crypto';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import request from 'supertest';
import {
  PERSON,
  SCHOOL,
  TENANT,
} from '../../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { SearchService } from '../../search/search.service';
import { loadAppModule } from '../testing/app-module-routes.spec-helper';
import {
  BASE,
  IDS,
  participationDatabase,
  programmeDatabase,
} from './G3.3.wave-a2-rows.spec-helper';

type Database = Record<string, unknown>;

/** Placeholders the application needs to boot; no service is reached. */
const BOOT_ENVIRONMENT = {
  DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'route-proof-placeholder',
  SUPABASE_JWT_SECRET: 'route-proof-placeholder-secret-32-characters',
  ENCRYPTION_KEY: 'route-proof-placeholder-key-32-characters',
  EVENT_FEED_CURSOR_SECRET: 'route-proof-placeholder-cursor-secret-32ch',
  FRONTEND_URL: 'http://localhost:8080',
  // Lets the test runtime accept the HS256 token signed below.
  AUTH_JWKS_VALIDATION: 'dual',
};

const SESSION = '30000000-0000-4000-8000-000000000001';

const bearer = () =>
  `Bearer ${sign(
    { sub: PERSON, role: 'authenticated', session_id: SESSION },
    BOOT_ENVIRONMENT.SUPABASE_JWT_SECRET,
    {
      algorithm: 'HS256',
      audience: 'authenticated',
      issuer: `${BOOT_ENVIRONMENT.SUPABASE_URL}/auth/v1`,
      expiresIn: 600,
    },
  )}`;

/** The account rows the global guards read for this person and tenant. */
function account(database: Database, subscription: string): Database {
  const one = (row: object) => () => Promise.resolve(row);
  return {
    profiles: {
      ...(database.profiles as object),
      findUnique: one({
        id: PERSON,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'active',
        updated_at: new Date(0),
        must_change_password: false,
      }),
    },
    tenants: {
      findUnique: one({
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      }),
    },
    tenant_subscription: {
      findUnique: one({
        status: subscription,
        current_period_end: new Date('2099-01-01T00:00:00Z'),
      }),
    },
  };
}

/** A table no scenario seeds answers as empty. */
const emptyTable = {
  findMany: () => Promise.resolve([]),
  findFirst: () => Promise.resolve(null),
  findUnique: () => Promise.resolve(null),
  count: () => Promise.resolve(0),
};

/** The idempotency store the global interceptor claims a key in. */
function idempotencyKeys() {
  const rows: Record<string, unknown>[] = [];
  return {
    create: ({ data }: { data: Record<string, unknown> }) => {
      rows.push({ ...data });
      return Promise.resolve(data);
    },
    findFirst: () => Promise.resolve(rows[0] ?? null),
    update: () => Promise.resolve(rows[0] ?? {}),
    updateMany: () => Promise.resolve({ count: rows.length }),
    deleteMany: () => Promise.resolve({ count: 0 }),
  };
}

let current: Database = {};
const prisma: unknown = new Proxy(
  {},
  {
    get: (_target, name: string) => {
      if (name === 'then') return undefined;
      return name in current ? current[name] : emptyTable;
    },
  },
);

let app: INestApplication;
const saved = { ...process.env };

beforeAll(async () => {
  Object.assign(process.env, BOOT_ENVIRONMENT);
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      loadAppModule({ fullSurface: true }),
    ],
  })
    .overrideProvider(SearchService)
    .useValue({})
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{ user?: object }>();
        req.user = { sub: PERSON, tenant_id: TENANT, sessionId: SESSION };
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();
}, 300_000);

afterAll(async () => {
  await app.close();
  process.env = saved;
});

type Removed = 'nothing' | 'staffGrant' | 'nomination';

/** Drops the publisher's staff role grant or nomination from the store. */
function without(database: Database, removed: Removed): Database {
  const grants = (database.access_grants as { rows: Record<string, unknown>[] })
    .rows;
  const kept = grants.filter((row) => {
    if (row.principal_id !== PERSON) return true;
    const staff = row.role === 'teacher';
    return removed === 'staffGrant'
      ? !staff
      : removed !== 'nomination' || staff;
  });
  grants.splice(0, grants.length, ...kept);
  return database;
}

const PARTICIPATION = '/api/v1/analytics/participation';
const PROGRAMME = `/api/v1/university/programmes/drafts/${IDS.mine}/publish`;
const evidence = () => ({
  intent_id: randomUUID(),
  reason: 'reviewed',
  evidence_ref: 'review-1',
  evidence_provenance: 'school reviewer record',
});

interface Route {
  id: string;
  status: number;
  database: () => Database | Promise<Database>;
  send: () => request.Test;
}

const definitions = () => participationDatabase(BASE);
const server = () => request(app.getHttpServer());

const ROUTES: readonly Route[] = [
  {
    id: 'university.programme.publish',
    status: 201,
    database: () => programmeDatabase(BASE),
    send: () =>
      server()
        .post(PROGRAMME)
        .set('Idempotency-Key', 'intent-route-proof')
        .send({ organization_id: SCHOOL }),
  },
  {
    id: 'analytics.participation_definition.draft',
    status: 201,
    database: definitions,
    send: () =>
      server()
        .post(`${PARTICIPATION}/definition-drafts?schoolId=${SCHOOL}`)
        .send({
          ...evidence(),
          code: 'route-count',
          inputs: ['materials_opened'],
          window_days: 7,
          formula_ref: 'raw_count_sum',
          permitted_use: 'school review',
          effective_from: '2027-01-01T00:00:00Z',
        }),
  },
  {
    id: 'analytics.participation_definition.publish',
    status: 201,
    database: definitions,
    send: () =>
      server()
        .post(
          `${PARTICIPATION}/definition-drafts/${IDS.mine}/publication?schoolId=${SCHOOL}`,
        )
        .send(evidence()),
  },
  {
    id: 'analytics.participation_definition.draft_list',
    status: 200,
    database: definitions,
    send: () =>
      server().get(`${PARTICIPATION}/definition-drafts?schoolId=${SCHOOL}`),
  },
  {
    id: 'analytics.participation_definition.version_list',
    status: 200,
    database: definitions,
    send: () =>
      server().get(`${PARTICIPATION}/definition-versions?schoolId=${SCHOOL}`),
  },
];

/** One request against a fresh store with the named row removed. */
async function answer(
  route: Route,
  removed: Removed,
  subscription = 'active',
): Promise<string> {
  const database = without(await route.database(), removed);
  current = {
    ...database,
    ...account(database, subscription),
    idempotency_keys: idempotencyKeys(),
  };
  const response = await route.send().set('Authorization', bearer());
  return `${response.status} ${response.body?.error?.code ?? ''}`.trim();
}

describe('wave a2 admitting case through the real route', () => {
  it.each(ROUTES.map((route) => [route.id, route] as const))(
    '%s admits a holder of access_grants rows only, and no one without them',
    async (_id, route) => {
      const answers = {
        nothing: await answer(route, 'nothing'),
        staffGrant: await answer(route, 'staffGrant'),
        nomination: await answer(route, 'nomination'),
      };
      expect((current.user_roles as { rows: unknown[] }).rows).toEqual([]);
      expect(answers).toEqual({
        nothing: String(route.status),
        staffGrant: expect.stringMatching(/^403 /),
        nomination: expect.stringMatching(/^403 /),
      });
    },
  );

  it('the global guards evaluate the person: an expired subscription is 402', async () => {
    expect(await answer(ROUTES[0], 'nothing', 'expired')).toBe(
      '402 SUBSCRIPTION.INACTIVE',
    );
  });
});
