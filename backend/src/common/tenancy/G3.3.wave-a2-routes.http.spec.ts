/**
 * INV-TENANCY-099, admitting case of wave a2 through the real route: the whole
 * application module with every global guard, the real controller, service and
 * named-approver check, with only SupabaseGuard stubbed for the session (and
 * the search index, which needs a server). The holder has access_grants rows
 * only: a school nomination and a live staff role grant. Without either row the
 * same request is refused.
 */
import { randomUUID } from 'node:crypto';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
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
};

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
        req.user = { sub: PERSON, tenant_id: TENANT, sessionId: randomUUID() };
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

describe('wave a2 admitting case through the real route', () => {
  it.each(ROUTES.map((route) => [route.id, route] as const))(
    '%s admits a holder of access_grants rows only, and no one without them',
    async (_id, route) => {
      const answers: Record<string, string> = {};
      for (const removed of ['nothing', 'staffGrant', 'nomination'] as const) {
        current = {
          ...without(await route.database(), removed),
          idempotency_keys: idempotencyKeys(),
        };
        const response = await route.send();
        answers[removed] =
          `${response.status} ${response.body?.error?.code ?? ''}`.trim();
      }
      expect((current.user_roles as { rows: unknown[] }).rows).toEqual([]);
      expect(answers).toEqual({
        nothing: String(route.status),
        staffGrant: expect.stringMatching(/^403 /),
        nomination: expect.stringMatching(/^403 /),
      });
    },
  );
});
