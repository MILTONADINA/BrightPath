/**
 * Feature 63 FR-013/FR-017 through the real route: the whole application module
 * with every global guard and the real named-approver check. SupabaseGuard is
 * stubbed only to say who is signed in; the store is in memory. The caller has
 * access_grants rows only. Each refusal differs from the admitted request in
 * one thing: the nomination, the school asked for, or a support session.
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
  SIBLING,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { loadAppModule } from '../common/testing/app-module-routes.spec-helper';
import {
  BASE,
  IDS,
  participationDatabase,
} from '../common/tenancy/G3.3.wave-a2-rows.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { SearchService } from '../search/search.service';

type Database = Record<string, unknown>;
type Rows = { rows: Record<string, unknown>[] };

/** Placeholders the application needs to boot; no service is reached. */
const BOOT_ENVIRONMENT = {
  DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'x'.repeat(40),
  SUPABASE_JWT_SECRET: 'x'.repeat(40),
  ENCRYPTION_KEY: 'x'.repeat(40),
  EVENT_FEED_CURSOR_SECRET: 'x'.repeat(40),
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

/** The account every global guard reads: active and subscribed. */
const account = (database: Database) => ({
  profiles: {
    ...(database.profiles as object),
    findUnique: () =>
      Promise.resolve({
        id: PERSON,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'active',
        updated_at: new Date(0),
        must_change_password: false,
      }),
  },
  tenants: {
    findUnique: () =>
      Promise.resolve({
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      }),
  },
  tenant_subscription: {
    findUnique: () =>
      Promise.resolve({
        status: 'active',
        current_period_end: new Date('2099-01-01T00:00:00Z'),
      }),
  },
});

const emptyTable = {
  findUnique: () => Promise.resolve(null),
  findFirst: () => Promise.resolve(null),
  findMany: () => Promise.resolve([]),
  count: () => Promise.resolve(0),
};

let current: Database = {};
let support: string | undefined;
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
        req.user = {
          sub: PERSON,
          tenant_id: TENANT,
          sessionId: SESSION,
          impersonationSessionId: support,
        };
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

const PARTICIPATION = '/api/v1/analytics/participation';
const server = () => request(app.getHttpServer());
const evidence = () => ({
  intent_id: randomUUID(),
  reason: 'reviewed',
  evidence_ref: 'review-1',
  evidence_provenance: 'school reviewer record',
});

interface Route {
  id: string;
  status: number;
  writes: boolean;
  send: (school: string) => request.Test;
}

const ROUTES: readonly Route[] = [
  {
    id: 'analytics.participation_definition.draft',
    status: 201,
    writes: true,
    send: (school) =>
      server()
        .post(`${PARTICIPATION}/definition-drafts?schoolId=${school}`)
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
    writes: true,
    send: (school) =>
      server()
        .post(
          `${PARTICIPATION}/definition-drafts/${IDS.mine}/publication?schoolId=${school}`,
        )
        .send(evidence()),
  },
  {
    id: 'analytics.participation_definition.draft_list',
    status: 200,
    writes: false,
    send: (school) =>
      server().get(`${PARTICIPATION}/definition-drafts?schoolId=${school}`),
  },
  {
    id: 'analytics.participation_definition.version_list',
    status: 200,
    writes: false,
    send: (school) =>
      server().get(`${PARTICIPATION}/definition-versions?schoolId=${school}`),
  },
];

const WRITTEN = [
  'participation_definition_drafts',
  'participation_definition_publications',
  'participation_indicator_definitions',
] as const;

const rowsWritten = async (database: Database) =>
  Promise.all(
    WRITTEN.map(async (name) => {
      const table = database[name] as {
        findMany: (query: object) => Promise<unknown[]>;
      };
      return (await table.findMany({})).length;
    }),
  );

/** One request against a fresh store. */
async function answer(
  route: Route,
  change: { school?: string; support?: string; unnamed?: boolean } = {},
) {
  const database: Database = participationDatabase(BASE);
  const grants = (database.access_grants as Rows).rows;
  if (change.unnamed) {
    const kept = grants.filter(
      (row) => row.principal_id !== PERSON || row.role === 'teacher',
    );
    grants.splice(0, grants.length, ...kept);
  }
  current = { ...database, ...account(database) };
  support = change.support;
  const before = await rowsWritten(database);
  const response = await route
    .send(change.school ?? SCHOOL)
    .set('Authorization', bearer());
  const after = await rowsWritten(database);
  return {
    answer: `${response.status} ${response.body?.error?.code ?? ''}`.trim(),
    wrote: after.join() !== before.join(),
    roleRows: (database.user_roles as Rows).rows.length,
  };
}

describe('Feature 63 FR-013/FR-017 participation definition admission', () => {
  describe.each(ROUTES.map((route) => [route.id, route] as const))(
    '%s',
    (_id, route) => {
      it('admits the named approver who holds access_grants rows only', async () => {
        await expect(answer(route)).resolves.toEqual({
          answer: String(route.status),
          wrote: route.writes,
          roleRows: 0,
        });
      });

      // APPROVER_NOT_NAMED: the school asked for has nobody who could approve.
      it.each([
        ['without the nomination', { unnamed: true }, 'APPROVER_REQUIRED'],
        [
          'for another school of the tenant',
          { school: SIBLING },
          'APPROVER_NOT_NAMED',
        ],
        ['in a support session', { support: 'x' }, 'APPROVER_REQUIRED'],
      ])('refuses %s and writes nothing', async (_name, change, code) => {
        const result = await answer(route, change);
        expect(result.answer).toBe(`403 INDICATOR.DEFINITION.${code}`);
        expect(result.wrote).toBe(false);
      });
    },
  );
});
