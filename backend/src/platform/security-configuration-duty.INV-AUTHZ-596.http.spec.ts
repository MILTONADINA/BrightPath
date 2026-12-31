/**
 * INV-AUTHZ-596 (feature 33 FR-031, FR-032): the exact roster duty, another
 * approver and a fresh step-up, through the real modules, the real global
 * guards and the real idempotency interceptor. Stubbed: who is signed in (the
 * session and its second factor), the elevation store, the installed roster
 * record (signed here, verified for real) and the database.
 */
import {
  type CanActivate,
  type ExecutionContext,
  Global,
  type INestApplication,
  Logger,
  Module,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import { OPERATOR_ROSTER_SCHEMA } from '../auth/role-grants/authority-operator-roster.helper';
import { OPERATOR_ROSTER_SOURCE } from '../auth/role-grants/authority-source.ports';
import {
  grantStoreFake,
  seedOperator,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { GovernedFakeDb } from '../common/security-content/governed-fake-db.spec-helper';
import { RedirectAllowlistLifecycleModule } from '../common/security-content/redirect-allowlist-lifecycle.module';
import { SecurityProfileLifecycleModule } from '../common/session-custody/security-profile-lifecycle.module';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import {
  bffFixture,
  principal,
} from '../release-catalogue/catalogue-owner-pass1.spec-helper';
import {
  TEST_TARGET,
  signEnvelope,
  testPolicy,
  testSigner,
} from '../release-authority/testing/release-authority.fixtures';
import type { BootPolicy } from '../release-authority/release-authority.types';

const id = (n: number) => `70000000-0000-4000-8000-0000000000${n}`;
const DRAFTER = id(11);
const APPROVER = id(12);
/** On the roster with other duties only. */
const OTHER = id(13);
/** Named for every duty, holds no grant. */
const UNGRANTED = id(14);

const PROFILES = 'platform/security-profiles';
const REDIRECTS = 'platform/redirect-allowlist';

const FAMILIES = [
  {
    base: PROFILES,
    query: 'profile_id=default',
    duty: 'platform.security_profile',
    table: 'security_profile_version_drafts',
    published: 'security_profile_version_publications',
    body: {
      profile_id: 'default',
      reason: 'first profile',
      parameters: {
        entries: { 'auth.login.identifier_limit': { allowed: [3, 4] } },
        required_provider_features: ['mfa'],
      },
      evidence_max_age_seconds: 600,
    },
    publication: { reason: 'approved' },
    shaped: 'parameters',
  },
  {
    base: REDIRECTS,
    query: 'surface=portal',
    duty: 'platform.redirect_allowlist',
    table: 'redirect_allowlist_version_drafts',
    published: 'redirect_allowlist_version_publications',
    body: {
      surface: 'portal',
      reason: 'domain change',
      origins: ['https://a.example.org'],
    },
    publication: { reason: 'approved' },
    shaped: 'origins',
  },
] as const;

const owner = testSigner('owner-1');
const anchors = testPolicy([
  { signer: owner, roles: ['OWNER_APPROVER'] },
]) as BootPolicy;

const at = (ms: number) => new Date(Date.now() + ms).toISOString();
const entry = (person_id: string, capabilities: string[]) => ({
  person_id,
  capabilities,
  effective_from: at(-60_000),
  expires_at: at(3_600_000),
  revoked: false,
});
const duties = (step: 'draft' | 'approve') =>
  FAMILIES.map((family) => `${family.duty}.${step}`);

const record = signEnvelope(
  {
    schema: OPERATOR_ROSTER_SCHEMA,
    target: TEST_TARGET,
    sequence: 1,
    issued_at: at(-120_000),
    expires_at: at(3_600_000),
    entries: [
      entry(DRAFTER, duties('draft')),
      entry(APPROVER, duties('approve')),
      entry(OTHER, ['ops.signal_inventory.approve', 'saas.catalog.approve']),
      entry(UNGRANTED, [...duties('draft'), ...duties('approve')]),
    ],
  },
  [owner],
);

let grants: ReturnType<typeof grantStoreFake>;
let governed: GovernedFakeDb;
let keys: Map<string, Record<string, unknown>>;

/** The one durable key store the interceptor reserves against. */
const idempotency = {
  create: ({ data }: { data: Record<string, unknown> }) => {
    if (keys.has(String(data.key)))
      return Promise.reject(
        Object.assign(new Error('taken'), { code: 'P2002' }),
      );
    keys.set(String(data.key), { ...data });
    return Promise.resolve(data);
  },
  findFirst: ({ where }: { where: { key: string } }) =>
    Promise.resolve(keys.get(where.key) ?? null),
  updateMany: ({
    where,
    data,
  }: {
    where: { key: string };
    data: Record<string, unknown>;
  }) => {
    const row = keys.get(where.key);
    if (row) keys.set(where.key, { ...row, ...data });
    return Promise.resolve({ count: row ? 1 : 0 });
  },
  update: ({
    where,
    data,
  }: {
    where: { key: string };
    data: Record<string, unknown>;
  }) => {
    const row = keys.get(where.key);
    if (!row) return Promise.reject(new Error('missing key row'));
    keys.set(where.key, { ...row, ...data });
    return Promise.resolve(row);
  },
  deleteMany: ({ where }: { where: { key: string } }) =>
    Promise.resolve({ count: keys.delete(where.key) ? 1 : 0 }),
};

/** Grant tables, lifecycle tables and the key store behind one client. */
const client: object = new Proxy(
  {},
  {
    get: (_target, name: string) => {
      if (name === 'then') return undefined;
      if (name === 'idempotency_keys') return idempotency;
      if (name === '$transaction')
        return (work: (tx: unknown) => unknown) =>
          governed.client.$transaction(() =>
            Promise.resolve(work(client) as never),
          );
      const source = name in grants ? grants : governed.client;
      return source[name as keyof typeof source];
    },
  },
);

let person = DRAFTER;
let tenant: string | null = null;
let actorSub: string | undefined;
let elevated = true;
let bff = bffFixture(principal(person, tenant));

/** Stands for the sign-in: who the request is and that MFA was completed. */
const session: CanActivate = {
  async canActivate(context: ExecutionContext) {
    await bff.intake.canActivate(context);
    const req = context.switchToHttp().getRequest<{ user: object }>();
    Object.assign(req.user, { actorSub });
    attachSnapshot(req, {
      kind: 'request',
      subjectId: person,
      principalTenantId: tenant,
      roleRows: [],
      mfa: {
        requireMfa: false,
        factor: { id: 'f', version: 1, verifiedAtMs: 1 },
        sessionProven: true,
        hasVerifiedFactor: true,
      },
    } as never);
    return true;
  },
};

const runtime = {
  context: {
    policy: { sessionHandle: () => 'handle' },
    store: {
      load: () =>
        Promise.resolve({
          binding: {
            userId: person,
            tenantId: tenant,
            sessionId: 'session-1',
            generation: 1,
          },
        }),
    },
    crypto: { digestHandle: () => 'digest' },
  },
  purposeElevation: {
    isElevated: (_ctx: unknown, purpose: string) =>
      Promise.resolve(elevated && purpose === 'PLATFORM_TENANT_LIFECYCLE'),
  },
};

@Global()
@Module({
  providers: [
    { provide: PrismaService, useValue: asPrisma(client) },
    { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
  ],
  exports: [PrismaService, WEB_CEREMONIES_RUNTIME],
})
class ProcessModule {}

let app: INestApplication;

beforeEach(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  grants = grantStoreFake();
  governed = new GovernedFakeDb();
  keys = new Map();
  for (const principal_id of [DRAFTER, APPROVER, OTHER])
    seedOperator(grants, { principal_id });
  grants.profiles.rows.push({
    id: UNGRANTED,
    tenant_id: null,
    status: 'active',
  });
  [person, tenant, actorSub, elevated] = [DRAFTER, null, undefined, true];

  const module = await Test.createTestingModule({
    imports: [
      ProcessModule,
      SecurityProfileLifecycleModule,
      RedirectAllowlistLifecycleModule,
    ],
    providers: [
      { provide: APP_GUARD, useValue: session },
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: MfaPolicyGuard },
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(asPrisma(client))
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue({
      current: () =>
        Promise.resolve({ record, anchors, revokedKeyIds: new Set() }),
    })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
});

afterEach(async () => {
  await app.close();
  jest.restoreAllMocks();
});

function signIn(who: string) {
  person = who;
  bff = bffFixture(principal(who, tenant));
}

let intents = 0;
const intent = () => id(20 + (intents += 1));

function post(path: string, body: object, key = intent()) {
  signIn(person);
  return request(app.getHttpServer())
    .post(`/${path}`)
    .set(bff.headers)
    .set('idempotency-key', key)
    .send(body);
}

function get(path: string) {
  signIn(person);
  return request(app.getHttpServer()).get(`/${path}`).set(bff.headers);
}

const code = (response: { body: unknown }) =>
  (response.body as { error?: { code?: string } }).error?.code;

const rows = (table: string) => governed.rows(table).length;

describe.each(FAMILIES)('INV-AUTHZ-596 $duty', (family) => {
  const reads = () => [
    `${family.base}/drafts?${family.query}`,
    `${family.base}/versions?${family.query}`,
    `${family.base}/in-force?${family.query}`,
  ];
  const draft = async () => {
    signIn(DRAFTER);
    const response = await post(`${family.base}/drafts`, {
      ...family.body,
      intent_id: intent(),
    });
    return `${family.base}/drafts/${(response.body as { id: string }).id}/publish`;
  };
  const publication = () => ({ ...family.publication, intent_id: intent() });

  it('is drafted by the draft duty and published by another person', async () => {
    const url = await draft();
    signIn(APPROVER);
    await post(url, publication()).expect(201);
    expect(rows(family.published)).toBe(1);
    for (const who of [DRAFTER, APPROVER]) {
      signIn(who);
      for (const path of reads()) await get(path).expect(200);
    }
  });

  it.each([
    ['another duty of the roster', OTHER],
    ['a roster entry with no live grant', UNGRANTED],
  ])('refuses %s every act and writes nothing', async (_label, who) => {
    const url = await draft();
    signIn(who);
    for (const response of [
      await post(`${family.base}/drafts`, {
        ...family.body,
        intent_id: intent(),
      }),
      await post(url, publication()),
      ...(await Promise.all(reads().map((path) => get(path)))),
    ]) {
      expect(response.status).toBe(403);
      expect(code(response)).toBe('SECURITY.VERSION.OPERATOR_REQUIRED');
    }
    expect(rows(family.table)).toBe(1);
    expect(rows(family.published)).toBe(0);
  });

  it('refuses the draft duty the publication and the approve duty a draft', async () => {
    const url = await draft();
    await post(url, publication()).expect(403);
    signIn(APPROVER);
    await post(`${family.base}/drafts`, {
      ...family.body,
      intent_id: intent(),
    }).expect(403);
    expect(rows(family.table)).toBe(1);
    expect(rows(family.published)).toBe(0);
  });

  it('refuses a support session and a tenant principal', async () => {
    const attempt = () =>
      post(`${family.base}/drafts`, { ...family.body, intent_id: intent() });
    actorSub = APPROVER;
    await attempt().expect(403);
    await get(reads()[0]).expect(403);
    actorSub = undefined;
    tenant = id(99);
    await attempt().expect(403);
    await get(reads()[0]).expect(403);
    expect(rows(family.table)).toBe(0);
  });

  it('a stale step-up is refused, and the same key then applies once', async () => {
    const url = await draft();
    signIn(APPROVER);
    const body = publication();
    const key = body.intent_id;
    elevated = false;
    const refused = await post(url, body, key).expect(403);
    expect(code(refused)).toBe('LIFECYCLE.STEP_UP.REQUIRED');
    expect(rows(family.published)).toBe(0);
    expect(keys.size).toBe(1); // the draft's own key only
    elevated = true;
    await post(url, body, key).expect(201);
    await post(url, body, key).expect(201);
    expect(rows(family.published)).toBe(1);
  });

  it('a draft needs the step-up too', async () => {
    elevated = false;
    const refused = await post(`${family.base}/drafts`, {
      ...family.body,
      intent_id: intent(),
    }).expect(403);
    expect(code(refused)).toBe('LIFECYCLE.STEP_UP.REQUIRED');
    expect(rows(family.table)).toBe(0);
  });

  it('refuses a section outside the closed request shape and writes nothing', async () => {
    signIn(DRAFTER);
    const response = await post(`${family.base}/drafts`, {
      ...family.body,
      [family.shaped]: { g36: [] },
      intent_id: intent(),
    });
    expect(response.status).toBe(400);
    expect(rows(family.table)).toBe(0);
  });

  it('answers the disabled refusal in a release-restricted runtime', async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const response = await post(`${family.base}/drafts`, {
        ...family.body,
        intent_id: intent(),
      }).expect(503);
      expect(code(response)).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      await get(reads()[0]).expect(503);
    } finally {
      process.env.NODE_ENV = previous;
    }
    expect(rows(family.table)).toBe(0);
  });
});
