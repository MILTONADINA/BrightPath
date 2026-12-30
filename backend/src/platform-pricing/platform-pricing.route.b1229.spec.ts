/**
 * b1229 / ledger BM-244: the six platform pricing routes over the real routes
 * and the whole AppModule guard chain (FR-031, FR-032, FR-034).
 *
 * Real: AppModule, every global and route guard (SupabaseGuard included), the
 * DTO pipe, the pricing services and authority, the operator bootstrap.
 * Doubled: the database (a predicate-evaluating in-memory store whose pricing
 * functions answer a fixed document).
 *
 * The operator grant is written by bootstrapFirstPlatformOperator. No product
 * route writes `saas.catalog.*` into a grant's operations yet, so the admitting
 * cases add it to that row by hand; that half is not proof of a product chain.
 */
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { sign as signJwt } from 'jsonwebtoken';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';
import {
  grantStoreFake,
  OPERATOR,
  table,
} from '../auth/role-grants/role-grants.spec-helper';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue/release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { SearchService } from '../search/search.service';

jest.setTimeout(180_000);

const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );

const PROVIDER = 'https://test.supabase.co';
const JWT_SECRET = 'b1229-pricing-jwt-secret-32-characters';
const EMAIL = 'operator@brightpath.example';
const ID = '7b0d2a52-7a39-4f2b-9a57-1c2a3d4e5f60';
const savedEnv = { ...process.env };

const price = {
  currency: 'KES',
  period: 'term',
  unit_minor: '12345',
  minimum_minor: '700000',
  prepaid: true,
  all_modules: true,
  setup_fee_minor: '0',
  sms_pricing: 'at_cost',
};
const priceDraft = {
  kind: 'price_list',
  effective_at: '2027-01-01T00:00:00Z',
  intent_id: 'intent-1',
  prices: { KENYA: price, AFRICA: price, WORLD: price },
};
const offerDraft = {
  valid_from: '2027-01-01T00:00:00Z',
  valid_to: '2027-02-01T00:00:00Z',
  entitlement_ends_at: '2027-05-01T00:00:00Z',
  tax_code: 'TEST',
  tax_rate: '0.0000',
  entitlements: {},
  terms_ref: 'TEST-TERMS',
  intent_id: 'intent-2',
};

const MANAGE = 'saas.catalog.manage';
const APPROVE = 'saas.catalog.approve';
type Capability = typeof MANAGE | typeof APPROVE;
type Route = [string, 'get' | 'post', string, object | undefined, Capability];
const BASE = '/api/v1/platform/pricing';
const ROUTES: Route[] = [
  [
    'list versions',
    'get',
    `${BASE}/versions?kind=region_map`,
    undefined,
    MANAGE,
  ],
  ['read in force', 'get', `${BASE}/versions/in-force`, undefined, MANAGE],
  ['draft a version', 'post', `${BASE}/versions`, priceDraft, MANAGE],
  [
    'approve a version',
    'post',
    `${BASE}/versions/${ID}/approve`,
    { intent_id: 'i-3' },
    APPROVE,
  ],
  [
    'draft an offer',
    'post',
    `${BASE}/schools/${ID}/offers`,
    offerDraft,
    MANAGE,
  ],
  [
    'approve an offer',
    'post',
    `${BASE}/school-offers/${ID}/approve`,
    { intent_id: 'i-4' },
    APPROVE,
  ],
];

type Row = Record<string, unknown>;

function world() {
  const base = grantStoreFake();
  base.profiles.rows.length = 0;
  base.profiles.rows.push({
    id: OPERATOR,
    tenant_id: null,
    status: 'active',
    archived_at: null,
    email: EMAIL,
  } as never);
  const tables = {
    access_grants: base.access_grants,
    access_grant_revocations: base.access_grant_revocations,
    platform_grant_revocations: base.platform_grant_revocations,
    control_plane_audit_facts: base.control_plane_audit_facts,
    audit_logs: base.audit_logs,
    profiles: base.profiles,
    public_users: base.public_users,
    user_roles: table([], []),
    user_sessions: table([], []),
    session_elevations: table([], []),
  };
  const empty = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    count: async () => 0,
    create: async ({ data }: { data: Row }) => ({ id: randomUUID(), ...data }),
    createMany: async () => ({ count: 0 }),
    update: async ({ data }: { data: Row }) => data,
    updateMany: async () => ({ count: 0 }),
    upsert: async ({ create }: { create: Row }) => create,
    deleteMany: async () => ({ count: 0 }),
  };
  /** Every pricing database function a request reached. */
  const pricingCalls: string[] = [];
  const raw = async (query: unknown, ...rest: unknown[]) => {
    const sql = query as { sql?: string; values?: unknown[] };
    const text = sql.sql ?? (query as string[]).join(' ');
    const values = sql.values ?? rest;
    const called = /public\.(platform_(?:price|school_offer)\w*)/.exec(text);
    if (called) {
      pricingCalls.push(called[1]);
      const document = { id: ID, offer_id: ID, items: [], next_cursor: null };
      return /_(draft|approve)$/.test(called[1])
        ? [{ document: { ok: true, document } }]
        : [{ document }];
    }
    if (text.includes('FROM public.profiles WHERE id'))
      return tables.profiles.rows
        .filter((p) => p.id === values[0])
        .map((p) => ({ id: p.id }));
    if (text.includes('auth_mfa_elevations'))
      return [
        {
          factor_id: 'totp-factor',
          elevated_at: new Date(),
          principal_epoch: 0,
          has_verified_factor: true,
        },
      ];
    if (text.includes('auth.sessions')) return [{ not_after: null }];
    if (text.includes('limiter_lock'))
      return [{ count: 1, blocked_until: null }];
    return [];
  };
  const store: object = new Proxy(
    {
      ...tables,
      $connect: async () => undefined,
      $disconnect: async () => undefined,
      $executeRaw: async () => 0,
      $queryRaw: raw,
      $transaction: async (work: (tx: object) => Promise<unknown>) =>
        work(store),
    },
    {
      get: (target, key) =>
        key === 'then' ? undefined : (Reflect.get(target, key) ?? empty),
    },
  );
  return { store, tables, pricingCalls };
}

describe('b1229 platform pricing over the real routes and guard chain', () => {
  const { store, tables, pricingCalls } = world();
  let app: INestApplication;
  let issued: string[];

  beforeAll(async () => {
    Object.assign(process.env, {
      NODE_ENV: 'test',
      SUPABASE_URL: PROVIDER,
      SUPABASE_ANON_KEY: 'b1229-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'b1229-service-role-key',
      SUPABASE_JWT_SECRET: JWT_SECRET,
      AUTH_JWKS_VALIDATION: 'dual',
      AUTH_HOOK_SECRET: 'b1229-test-hook-secret',
      AUTH_CEREMONY_HASH_KEY: Buffer.alloc(32, 13).toString('base64url'),
      DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
      ENCRYPTION_KEY: 'b1229-test-encryption-key-32-characters',
      EVENT_FEED_CURSOR_SECRET: randomUUID(),
      CRON_SECRET: 'c'.repeat(48),
      FRONTEND_URL: 'https://portal.brightpath.example',
    });
    resetPurposeKeysForTest();
    const { AppModule } =
      jest.requireActual<typeof import('../app.module')>('../app.module');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(store)
      .overrideProvider(SearchService)
      .useValue({})
      .compile();
    app = moduleRef.createNestApplication({ rawBody: true, logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
    await expect(
      bootstrapFirstPlatformOperator(asPrisma(store), {
        principalId: OPERATOR,
        reason: 'b1229 first operator',
      }),
    ).resolves.toMatchObject({ ok: true });
    issued = [...(tables.access_grants.rows[0].operations as string[])];
  }, 180_000);

  afterAll(async () => {
    await app?.close();
    for (const key of Object.keys(process.env))
      if (!(key in savedEnv)) delete process.env[key];
    Object.assign(process.env, savedEnv);
    resetPurposeKeysForTest();
  });

  beforeEach(() => {
    pricingCalls.length = 0;
    tables.access_grants.rows[0].operations = [...issued];
  });

  const holding = (...capabilities: Capability[]) => {
    tables.access_grants.rows[0].operations = [...issued, ...capabilities];
  };

  const call = ([, method, path, body]: Route) => {
    const token = signJwt(
      {
        sub: OPERATOR,
        email: EMAIL,
        role: 'authenticated',
        aud: 'authenticated',
        iss: `${PROVIDER}/auth/v1`,
        session_id: 'session-operator',
      },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '10m' },
    );
    const sent = request(app.getHttpServer() as Parameters<typeof request>[0])
      [method](path)
      .set('Authorization', `Bearer ${token}`);
    return body ? sent.send(body) : sent;
  };

  /** The authority's own refusal, naming the capability the grant lacks. */
  async function lacking(route: Route) {
    const answer = await call(route);
    expect(answer.status).toBe(403);
    expect(answer.body).toMatchObject({
      error: {
        code: 'LIFECYCLE.OPERATION.NOT_GRANTED',
        details: { capability: route[4] },
      },
    });
    expect(pricingCalls).toEqual([]);
  }

  it.each(ROUTES)(
    '%s: the bootstrapped operator grant, which holds no saas capability, is refused',
    async (...route) => {
      expect(issued.filter((id) => id.startsWith('saas.'))).toEqual([]);
      await lacking(route);
    },
  );

  it.each(ROUTES)(
    '%s: a grant holding only the other capability is refused',
    async (...route) => {
      holding(route[4] === MANAGE ? APPROVE : MANAGE);
      await lacking(route);
    },
  );

  it.each(ROUTES)(
    '%s: a grant holding the capability is admitted outside a release',
    async (...route) => {
      holding(route[4]);
      const answer = await call(route);
      expect(answer.status).toBe(route[1] === 'post' ? 201 : 200);
      expect(pricingCalls).toHaveLength(1);
    },
  );

  it.each(ROUTES)(
    '%s: a release-restricted runtime answers the disabled refusal',
    async (...route) => {
      // The refusal of a listed row, not of a route that is not served.
      const binding = `${route[1].toUpperCase()} ${route[2]
        .split('?')[0]
        .replace(`/schools/${ID}`, '/schools/:schoolId')
        .replace(`/school-offers/${ID}`, '/school-offers/:offerId')
        .replace(`/versions/${ID}`, '/versions/:draftId')}`;
      expect(
        decideCatalogueGate({
          binding,
          index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
          admitted: new Set(),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter((row) => row.binding === binding),
      ).toHaveLength(1);
      holding(MANAGE, APPROVE);
      process.env.NODE_ENV = 'production';
      try {
        const answer = await call(route);
        // The release admission guard answers first: nothing admits the route.
        expect(answer.status).toBe(503);
        expect(answer.body).toMatchObject({
          error: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
        });
        expect(pricingCalls).toEqual([]);
      } finally {
        process.env.NODE_ENV = 'test';
      }
    },
  );
});
