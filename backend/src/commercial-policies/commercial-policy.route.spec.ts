/**
 * INV-AUTHZ-564 / J136 (PROVISIONAL), AC1: the cancellation policy routes over
 * the real routes and the whole AppModule guard chain.
 *
 * Real: AppModule, every global and route guard (SupabaseGuard included), the
 * DTO pipe, the service, the authority and the authority-source resolver, the
 * operator bootstrap and the SQL (an in-memory PostgreSQL running both
 * commercial-policy migrations). Doubled: the identity and grant store (the
 * predicate-evaluating in-memory store), the installed roster (signed with a
 * throwaway key), its order mark and the step-up port. The takes-effect test
 * runs the real step-up.
 */
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { sign as signJwt } from 'jsonwebtoken';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';
import {
  ADMIN,
  grantStoreFake,
  OPERATOR,
  seedOperator,
  TENANT_A,
  TENANT_B,
  table,
} from '../auth/role-grants/role-grants.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import { TENANCY_LIFECYCLE_STEP_UP } from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { SearchService } from '../search/search.service';
import { pgliteSql } from './commercial-policy-pglite.spec-helper';
import { liveRoster } from './commercial-policy-roster.spec-helper';

jest.setTimeout(180_000);

const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );

const PROVIDER = 'https://test.supabase.co';
const JWT_SECRET = 'x'.repeat(40);
const APPROVER = '2a000000-0000-4000-8000-0000000000aa';
const MANAGE = 'saas.catalog.manage';
const APPROVE = 'saas.catalog.approve';
const BASE = '/api/v1/platform/commercial-policies/cancellation';
const savedEnv = { ...process.env };

const terms = {
  intent_id: 'draft-1',
  reason: 'Signed agreement',
  notice_period_days: 11,
  appeal_period_days: 7,
  reactivation_window_days: 13,
  retained_paths: ['export', 'rights'],
  source_ref: 'agreement-7',
};

type Row = Record<string, unknown>;

function world(pg: ReturnType<typeof pgliteSql>) {
  const base = grantStoreFake();
  base.profiles.rows.push({
    id: OPERATOR,
    tenant_id: null,
    status: 'active',
    archived_at: null,
    email: 'operator@brightpath.example',
  } as never);
  for (const row of base.profiles.rows as Row[]) row.status ??= 'active';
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
    // The school tenant is paid up, so the paywall is not what refuses it.
    tenant_subscription: table([{ tenant_id: TENANT_A, status: 'active' }], []),
    tenants: table([{ id: TENANT_A, status: 'active', is_active: true }], []),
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
  const raw = async (query: unknown, ...rest: unknown[]) => {
    const sql = query as { text?: string; sql?: string; values?: unknown[] };
    const text = sql.text ?? sql.sql ?? (query as string[]).join(' ');
    const values = sql.values ?? rest;
    if (
      /commercial_policy|tenant_cancellation_policies|SELECT id(, name)? FROM public\.tenants/.test(
        text,
      ) ||
      String(values[0]).startsWith('commercial-policy:')
    )
      return pg.query(text, values);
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
      $transaction: (work: (tx: object) => Promise<unknown>) =>
        pg.transaction(() => work(store)),
    },
    {
      get: (target, key) =>
        key === 'then' ? undefined : (Reflect.get(target, key) ?? empty),
    },
  );
  return { base, store, tables };
}

describe('J136 cancellation policy routes over the real guard chain', () => {
  const pg = pgliteSql();
  const { base, store, tables } = world(pg);
  const roster = liveRoster();
  const steppedUp = new Set<string>();
  let app: INestApplication;

  beforeAll(async () => {
    for (const file of ['base', 'schema'])
      await pg.exec(
        readFileSync(
          join(__dirname, `commercial-policy-${file}.spec-helper.sql`),
          'utf8',
        ),
      );
    await pg.exec('ALTER TABLE public.tenants ADD COLUMN name text');
    await pg.exec(
      readFileSync(
        join(__dirname, 'commercial-policy-typed-terms.spec-helper.sql'),
        'utf8',
      ),
    );
    await pg.query(
      'INSERT INTO public.tenants (id, name) VALUES ($1, $2), ($3, $4)',
      [TENANT_A, 'Acacia School', TENANT_B, 'Baobab School'],
    );
    Object.assign(process.env, {
      NODE_ENV: 'test',
      SUPABASE_URL: PROVIDER,
      SUPABASE_ANON_KEY: 'j136-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'j136-service-role-key',
      SUPABASE_JWT_SECRET: JWT_SECRET,
      AUTH_JWKS_VALIDATION: 'dual',
      AUTH_HOOK_SECRET: 'j136-test-hook-secret',
      AUTH_CEREMONY_HASH_KEY: Buffer.alloc(32, 13).toString('base64url'),
      DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
      ENCRYPTION_KEY: 'j136-test-encryption-key-32-characters',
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
      .overrideProvider(OPERATOR_ROSTER_SOURCE)
      .useValue(roster.source)
      .overrideProvider(OPERATOR_ROSTER_MARK)
      .useValue(roster.mark)
      .overrideProvider(TENANCY_LIFECYCLE_STEP_UP)
      .useValue({
        hasFreshElevation: (actor: string) =>
          Promise.resolve(steppedUp.has(actor)),
      })
      .compile();
    app = moduleRef.createNestApplication({ rawBody: true, logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
    await expect(
      bootstrapFirstPlatformOperator(asPrisma(store), {
        principalId: OPERATOR,
        reason: 'j136 first operator',
      }),
    ).resolves.toMatchObject({ ok: true });
    seedOperator(base, { principal_id: APPROVER });
  }, 180_000);

  afterAll(async () => {
    await app?.close();
    await pg.close();
    for (const key of Object.keys(process.env))
      if (!(key in savedEnv)) delete process.env[key];
    Object.assign(process.env, savedEnv);
    resetPurposeKeysForTest();
  });

  const grantOf = (principal: string) =>
    tables.access_grants.rows.find((row) => row.principal_id === principal)!;
  /** What the signed roster names each operator for. */
  const naming = (operator: string[], approver: string[]) =>
    roster.install({ [OPERATOR]: operator, [APPROVER]: approver });
  beforeEach(async () => {
    steppedUp.clear();
    steppedUp.add(OPERATOR).add(APPROVER);
    grantOf(OPERATOR).status = 'ACTIVE';
    grantOf(APPROVER).status = 'ACTIVE';
    await naming([MANAGE], [APPROVE]);
  });

  const call = (
    principal: string,
    method: 'get' | 'post',
    path: string,
    body?: object,
    headers: Record<string, string> = {},
  ) => {
    const token = signJwt(
      {
        sub: principal,
        email: `${principal}@example.test`,
        role: 'authenticated',
        aud: 'authenticated',
        iss: `${PROVIDER}/auth/v1`,
        session_id: `session-${principal}`,
      },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '10m' },
    );
    const sent = request(app.getHttpServer() as Parameters<typeof request>[0])
      [method](path)
      .set({ Authorization: `Bearer ${token}`, ...headers });
    return body ? sent.send(body) : sent;
  };

  const count = async (name: string) =>
    (
      (await pg.query(`SELECT count(*)::int AS n FROM public.${name}`, [])) as {
        n: number;
      }[]
    )[0].n;

  const draftPath = `${BASE}/tenants/${TENANT_A}/drafts`;
  const reads = [`${BASE}/tenants`, draftPath];
  const publication = (id: string) => `${BASE}/drafts/${id}/publication`;

  it('drafts for the chosen tenant and publishes as a second operator', async () => {
    const tenants = await call(OPERATOR, 'get', `${BASE}/tenants`);
    expect(tenants.status).toBe(200);
    expect(tenants.body.data.data).toEqual([
      { id: TENANT_A, name: 'Acacia School' },
      { id: TENANT_B, name: 'Baobab School' },
    ]);

    const drafted = await call(OPERATOR, 'post', draftPath, terms);
    expect(drafted.status).toBe(201);
    expect(drafted.body.data).toMatchObject({
      tenant_id: TENANT_A,
      notice_period_days: 11,
      retained_paths: ['export', 'rights'],
      drafted_by: OPERATOR,
    });

    // The approver reads the drafts with the approve operation alone.
    const listed = await call(APPROVER, 'get', draftPath);
    expect(listed.status).toBe(200);
    expect(listed.body.data.data).toMatchObject([
      { id: drafted.body.data.id, published_at: null },
    ]);

    const published = await call(
      APPROVER,
      'post',
      publication(drafted.body.data.id),
      { intent_id: 'publish-1' },
    );
    expect(published.status).toBe(201);
    expect(published.body.data).toMatchObject({
      version: 1,
      published_by: APPROVER,
    });
    await expect(
      pg.query(
        `SELECT tenant_id, notice_period_days, approved_by
         FROM public.tenant_cancellation_policies`,
        [],
      ),
    ).resolves.toEqual([
      { tenant_id: TENANT_A, notice_period_days: 11, approved_by: APPROVER },
    ]);
  });

  it('refuses the drafter as approver, even holding both operations', async () => {
    await naming([MANAGE, APPROVE], [APPROVE]);
    const drafted = await call(OPERATOR, 'post', draftPath, {
      ...terms,
      intent_id: 'self',
    });
    expect(drafted.status).toBe(201);
    const before = await count('commercial_policy_publications');
    const refused = await call(
      OPERATOR,
      'post',
      publication(drafted.body.data.id),
      { intent_id: 'self-publish' },
    );
    expect(refused.status).toBe(403);
    expect(refused.body.error.details).toEqual({ reason: 'self_publication' });
    expect(await count('commercial_policy_publications')).toBe(before);
  });

  const refusedEverywhere = async (code: ErrorCode) => {
    const before = await count('commercial_policy_drafts');
    for (const [method, path, body, capability] of [
      ['post', draftPath, { ...terms, intent_id: 'none' }, MANAGE],
      ['post', publication(randomUUID()), { intent_id: 'none' }, APPROVE],
      ['get', reads[0], undefined, APPROVE],
      ['get', reads[1], undefined, APPROVE],
    ] as const) {
      const principal = capability === MANAGE ? OPERATOR : APPROVER;
      const refused = await call(principal, method, path, body);
      expect(refused.status).toBe(403);
      expect(refused.body.error.code).toBe(code);
    }
    expect(await count('commercial_policy_drafts')).toBe(before);
  };

  it('refuses an operator the roster does not name for the step', async () => {
    await naming([], []);
    await refusedEverywhere(ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED);
  });

  it('refuses a rostered operator whose stored grant is not live', async () => {
    grantOf(OPERATOR).status = 'REVOKED';
    grantOf(APPROVER).status = 'REVOKED';
    for (const [method, path] of [
      ['get', reads[0]],
      ['get', reads[1]],
    ] as const)
      expect((await call(OPERATOR, method, path)).status).toBe(403);
    expect(
      (await call(OPERATOR, 'post', draftPath, { ...terms, intent_id: 'dead' }))
        .status,
    ).toBe(403);
  });

  it('needs a platform step-up to draft and to publish, never to read', async () => {
    steppedUp.clear();
    for (const [principal, path, body] of [
      [OPERATOR, draftPath, { ...terms, intent_id: 'cold' }],
      [APPROVER, publication(randomUUID()), { intent_id: 'cold' }],
    ] as const) {
      const refused = await call(principal, 'post', path, body);
      expect(refused.status).toBe(403);
      expect(refused.body.error.code).toBe(
        ErrorCode.LIFECYCLE_STEP_UP_REQUIRED,
      );
    }
    expect((await call(OPERATOR, 'get', reads[0])).status).toBe(200);
  });

  it('refuses a read until a write has recorded the roster order', async () => {
    await roster.install({ [OPERATOR]: [MANAGE] }, false);
    expect((await call(OPERATOR, 'get', reads[0])).status).toBe(403);
    expect(
      (await call(OPERATOR, 'post', draftPath, { ...terms, intent_id: 'mark' }))
        .status,
    ).toBe(201);
    expect((await call(OPERATOR, 'get', reads[0])).status).toBe(200);
  });

  it('keeps each operation to its own step', async () => {
    const drafted = await call(APPROVER, 'post', draftPath, {
      ...terms,
      intent_id: 'approver-drafts',
    });
    expect(drafted.body.error.details).toMatchObject({ capability: MANAGE });
    expect(drafted.body.error.code).toBe(
      ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
    );
    const published = await call(OPERATOR, 'post', publication(randomUUID()), {
      intent_id: 'manager-publishes',
    });
    expect(published.body.error.details).toMatchObject({ capability: APPROVE });
  });

  it.each([
    ['post', draftPath, { ...terms, intent_id: 'school' }],
    ['post', publication(randomUUID()), { intent_id: 'school' }],
    ['get', reads[0], undefined],
    ['get', reads[1], undefined],
  ] as const)('refuses a school user: %s %s', async (method, path, body) => {
    const refused = await call(ADMIN, method, path, body);
    expect(refused.status).toBe(403);
    expect(refused.body.error.message).toContain(
      'Platform operator authority required',
    );
  });

  it('refuses a support session before any policy is read or written', async () => {
    const before = await count('commercial_policy_drafts');
    for (const [method, path, body] of [
      ['post', draftPath, { ...terms, intent_id: 'support' }],
      ['get', draftPath, undefined],
    ] as const) {
      const refused = await call(OPERATOR, method, path, body, {
        'x-impersonation-token':
          'impersonation_123e4567-e89b-42d3-a456-426614174000',
      });
      // The real session strategy refuses any impersonation token, before any
      // route guard runs.
      expect(refused.status).toBe(401);
      expect(refused.body.data ?? null).toBeNull();
    }
    expect(await count('commercial_policy_drafts')).toBe(before);
  });

  it('answers not found for a tenant or a draft that does not exist', async () => {
    const unknown = `${BASE}/tenants/${randomUUID()}/drafts`;
    for (const [principal, method, path, body, missing] of [
      [OPERATOR, 'get', unknown, undefined, 'Tenant'],
      [OPERATOR, 'post', unknown, { ...terms, intent_id: 'ghost' }, 'Tenant'],
      [
        APPROVER,
        'post',
        publication(randomUUID()),
        { intent_id: 'ghost' },
        'Draft',
      ],
    ] as const) {
      const answer = await call(principal, method, path, body);
      expect(answer.status).toBe(404);
      expect(answer.body.error).toMatchObject({
        code: ErrorCode.RESOURCE_NOT_FOUND,
        message: `${missing} not found`,
      });
    }
  });

  it('takes no tenant from a body or a query', async () => {
    for (const [method, path, body] of [
      ['post', draftPath, { ...terms, tenant_id: TENANT_B }],
      ['get', `${draftPath}?tenant_id=${TENANT_B}`, undefined],
      [
        'post',
        publication(randomUUID()),
        { intent_id: 'x', tenant_id: TENANT_B },
      ],
    ] as const)
      expect((await call(OPERATOR, method, path, body)).status).toBe(400);
  });

  it.each([
    ['post', draftPath, terms],
    ['post', publication(randomUUID()), { intent_id: 'r' }],
    ['get', reads[0], undefined],
    ['get', reads[1], undefined],
  ] as const)(
    'a release-restricted runtime refuses %s %s',
    async (method, path, body) => {
      await naming([MANAGE, APPROVE], [APPROVE]);
      process.env.NODE_ENV = 'production';
      try {
        const refused = await call(OPERATOR, method, path, body);
        expect(refused.status).toBe(503);
        expect(refused.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      } finally {
        process.env.NODE_ENV = 'test';
      }
    },
  );
});
