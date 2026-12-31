/**
 * J201 (feature 93 FR-015/FR-016): the platform subscription policy routes over
 * the whole-chain database. The real grant guard, the real authority source
 * with a signed roster and the real roster mark decide; only who is signed in
 * (SupabaseGuard and the BFF ceremony context) and the elevation row are
 * supplied by the test.
 */
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { MfaPolicyGuard } from '../../auth/mfa-policy.guard';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { WebhookEventTypeCatalogueController } from '../../integrations/webhook-event-types/webhook-event-type-catalogue.controller';
import { WebhookEventTypeCatalogueService } from '../../integrations/webhook-event-types/webhook-event-type-catalogue.service';
import { CataloguePublicationService } from '../../platform/catalogue-publication.service';
import { PUBLICATION_REVIEW_PORT } from '../../platform/catalogue-publication.types';
import { NamedPublicationReview } from '../../platform/catalogue-named-review.helper';
import { NAMED_APPROVER } from '../../approver-grants/named-approver.service';
import { webhookJourney } from './webhook-journey.spec-helper';
import request = require('supertest');
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import { rosterFixture } from '../../auth/role-grants/authority-source.spec-helper';
import { PrismaOperatorRosterMark } from '../../auth/role-grants/operator-roster-mark.store';
import { bootstrapFirstPlatformOperator } from '../../auth/role-grants/platform-operator-bootstrap.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { elevationPurposeFor } from '../../auth/web-credentials/elevation-purpose-routes';
import { WEB_CEREMONIES_RUNTIME } from '../../auth/web-ceremonies/web-ceremonies.token';
import { PlatformOperatorActs } from '../../platform/platform-operator-acts';
import { PrismaService } from '../../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../../release-authority/testing/release-authority-pglite.fixtures';
import { SubscriptionPolicyController } from './subscription-policy.controller';
import { SubscriptionPolicyService } from './subscription-policy.service';

jest.mock('../../auth/web-ceremonies/ceremony-context.helper', () => ({
  resolveCeremonyContext: (_deps: unknown, req: { user?: { sub?: string } }) =>
    Promise.resolve({ userId: req.user?.sub, tenantId: null }),
}));

jest.setTimeout(180_000);

const DRAFTER = '11111111-1111-4111-8111-111111111111';
const SECOND = '22222222-2222-4222-8222-222222222222';
const UNNAMED = '33333333-3333-4333-8333-333333333333';
const UNGRANTED = '44444444-4444-4444-8444-444444444444';
const TENANT = '55555555-5555-4555-8555-555555555555';
const CAPABILITIES = [
  'platform.subscription_policy.read',
  'platform.subscription_policy.draft',
  'platform.subscription_policy.publish',
];
const BASE = '/platform/subscription-policies';

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let steppedUp = true;
const saved = { ...process.env };

const session: CanActivate = {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      user?: {
        sub?: string;
        actorSub?: string;
        tenant_id?: string;
        role?: string;
      };
    }>();
    req.user = {
      sub: req.headers['x-test-user'],
      actorSub: req.headers['x-test-actor'],
      tenant_id: req.headers['x-test-tenant'],
      role: req.headers['x-test-role'],
    };
    const proven = !req.headers['x-test-proof'];
    const snapshot = {
      kind: 'request',
      subjectId: req.user.sub ?? '',
      tenantId: null,
      leafSchoolId: null,
      userActive: true,
      tenantActive: true,
      subscriptionActive: true,
      assurance: 'aal2' as const,
      revoked: false,
      capabilities: new Set<string>(),
      takenAt: new Date().toISOString(),
      roleRows: [],
      mfa: {
        grantRequiresMfa: true,
        sessionProven: proven,
        factor: proven ? { verifiedAtMs: Date.now() } : null,
      },
    };
    attachSnapshot(req, snapshot);
    return true;
  },
};

async function seedOperators() {
  for (const id of [DRAFTER, SECOND, UNNAMED, UNGRANTED]) {
    const email = `${id}@example.test`;
    await prisma.$executeRaw`INSERT INTO auth.users (id, email) VALUES (${id}::uuid, ${email}) ON CONFLICT DO NOTHING`;
    await prisma.profiles.upsert({
      where: { id },
      create: { id, status: 'active' },
      update: { status: 'active' },
    });
    await prisma.public_users.upsert({
      where: { id },
      create: {
        id,
        tenant_id: null,
        email,
        first_name: 'Test',
        last_name: 'Operator',
      },
      update: {},
    });
  }
  const first = await bootstrapFirstPlatformOperator(prisma, {
    principalId: DRAFTER,
    reason: 'route fixture',
  });
  if (!first.ok) throw new Error(first.reason);
  const grant = await prisma.access_grants.findFirstOrThrow({
    where: { principal_id: DRAFTER, role: 'platform_operator' },
  });
  for (const principal of [SECOND, UNNAMED]) {
    await prisma.access_grants.create({
      data: {
        ...grant,
        id: randomUUID(),
        principal_id: principal,
        granted_by: DRAFTER,
        intent_id: randomUUID(),
        grant_key: principal.replace(/-/g, '').padEnd(64, '0'),
      },
    });
  }
}

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  prisma = db.prisma;
  await seedOperators();
  await prisma.tenants.create({
    data: {
      id: TENANT,
      name: 'Test School',
      slug: 'test-school',
      type: 'school',
      country_code: 'KE',
    },
  });

  const now = Date.now();
  const roster = rosterFixture({
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + 3_600_000),
    rawEntries: [DRAFTER, SECOND, UNGRANTED].map((person_id) => ({
      person_id,
      capabilities: CAPABILITIES,
      effective_from: new Date(now - 60_000).toISOString(),
      expires_at: new Date(now + 3_600_000).toISOString(),
      revoked: false,
    })),
  }).current();

  const moduleRef = await Test.createTestingModule({
    controllers: [
      SubscriptionPolicyController,
      WebhookEventTypeCatalogueController,
    ],
    providers: [
      WebhookEventTypeCatalogueService,
      CataloguePublicationService,
      { provide: PUBLICATION_REVIEW_PORT, useClass: NamedPublicationReview },
      {
        provide: NAMED_APPROVER,
        useValue: { isNamedApprover: () => Promise.resolve(false) },
      },
      SubscriptionPolicyService,
      PlatformOperatorActs,
      { provide: PrismaService, useValue: prisma },
      {
        provide: AuthoritySourceResolver,
        useValue: new AuthoritySourceResolver(
          prisma,
          undefined,
          undefined,
          undefined,
          { current: () => Promise.resolve(roster) },
          new PrismaOperatorRosterMark(prisma),
        ),
      },
      {
        provide: WEB_CEREMONIES_RUNTIME,
        useValue: {
          context: {},
          purposeElevation: {
            isElevated: () => Promise.resolve(steppedUp),
          },
        },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (ctx: ExecutionContext) =>
        Boolean(ctx.switchToHttp().getRequest().user?.sub),
    })
    .compile();
  app = moduleRef.createNestApplication();
  app.useGlobalGuards(session, new MfaPolicyGuard(new Reflector(), prisma));
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
  process.env = saved;
  jest.restoreAllMocks();
});

let sequence = 0;
const body = (over: Record<string, unknown> = {}) => ({
  intent_id: randomUUID(),
  skew_tolerance_seconds: 60,
  minimum_rights: ['export'],
  effective_at: new Date(Date.now() + ++sequence * 86_400_000).toISOString(),
  reason: 'test',
  ...over,
});
const post = (path: string, user: string, payload: object = {}) =>
  request(app.getHttpServer())
    .post(`${BASE}${path}`)
    .set('x-test-user', user)
    .send(payload);
const get = (path: string, user: string) =>
  request(app.getHttpServer()).get(`${BASE}${path}`).set('x-test-user', user);

it('J197: grant-only author and reviewer publish and withdraw a type', async () => {
  await webhookJourney(app, DRAFTER, SECOND, UNGRANTED);
});

describe('J201 admission', () => {
  it('admits a granted, rostered, stepped-up operator and a second publishes', async () => {
    const draft = await post('/drafts', DRAFTER, body()).expect(201);
    await post(`/drafts/${draft.body.id}/publication`, SECOND).expect(201);
    await get('', SECOND).expect(200);
    const page = await get('/drafts', DRAFTER).expect(200);
    expect(page.body.pagination).toBe('LIVE_KEYSET');
    const facts = await prisma.control_plane_audit_facts.findMany({
      where: { action: { startsWith: 'subscription_policy.' } },
      orderBy: { created_at: 'asc' },
    });
    expect(facts.map((f) => [f.action, f.actor_id])).toEqual([
      ['subscription_policy.drafted', DRAFTER],
      ['subscription_policy.published', SECOND],
    ]);
  });

  it('publishes a school draft as that school policy', async () => {
    const draft = await post(
      '/drafts',
      DRAFTER,
      body({ tenant_id: TENANT }),
    ).expect(201);
    const published = await post(
      `/drafts/${draft.body.id}/publication`,
      SECOND,
    ).expect(201);
    expect(published.body.tenant_id).toBe(TENANT);
  });

  it('refuses the drafter as publisher', async () => {
    const draft = await post('/drafts', DRAFTER, body()).expect(201);
    await post(`/drafts/${draft.body.id}/publication`, DRAFTER).expect(403);
  });

  it.each([
    ['a granted operator the roster does not name', UNNAMED],
    ['a rostered person with no platform grant', UNGRANTED],
  ])('refuses %s', async (_label, user) => {
    await post('/drafts', user, body()).expect(403);
    await get('/drafts', user).expect(403);
    await get('', user).expect(403);
  });

  it('refuses a support session on writes and reads', async () => {
    await post('/drafts', DRAFTER, body())
      .set('x-test-actor', SECOND)
      .expect(403);
    await get('/drafts', DRAFTER).set('x-test-actor', SECOND).expect(403);
  });

  it('refuses a write without a fresh step-up', async () => {
    const intent = body();
    await post('/drafts', UNGRANTED, intent)
      .set('x-test-role', 'platform_admin')
      .expect(403);
    await post('/drafts', DRAFTER, intent)
      .set('x-test-tenant', TENANT)
      .expect(403);
    await post('/drafts', DRAFTER, intent)
      .set('x-test-proof', 'expired')
      .expect(403);
    await post('/drafts', DRAFTER, {
      ...intent,
      reason: 'account 123456789012',
    }).expect(400);
    const draft = await post('/drafts', DRAFTER, body()).expect(201);
    steppedUp = false;
    try {
      await post('/drafts', DRAFTER, intent).expect(403);
      await post('/drafts', DRAFTER, body()).expect(403);
      await post(`/drafts/${draft.body.id}/publication`, SECOND).expect(403);
      await get('/drafts', DRAFTER).expect(200);
    } finally {
      steppedUp = true;
    }
    const created = await post('/drafts', DRAFTER, intent).expect(201);
    const replay = await post('/drafts', DRAFTER, intent).expect(201);
    expect(replay.body.id).toBe(created.body.id);
  });

  it('maps both writes to the platform step-up purpose', () => {
    for (const handler of ['draft', 'publish']) {
      expect(elevationPurposeFor('SubscriptionPolicyController', handler)).toBe(
        'PLATFORM_TENANT_LIFECYCLE',
      );
    }
  });

  it.each([true, false])(
    'one intent across scopes, school first: %s',
    async (schoolFirst) => {
      const payload = body();
      const school = { ...payload, tenant_id: TENANT };
      const submissions = schoolFirst ? [school, payload] : [payload, school];
      const results = await Promise.all(
        submissions.map((dto) => post('/drafts', DRAFTER, dto)),
      );
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(results.find((r) => r.status === 409)?.body.code).toBe(
        'LIFECYCLE.INTENT.CONFLICT',
      );
      const where = { intent_id: payload.intent_id };
      const drafts = [
        ...(await prisma.subscription_policy_drafts.findMany({
          where,
          take: 2,
        })),
        ...(await prisma.platform_default_subscription_policy_drafts.findMany({
          where,
          take: 2,
        })),
      ];
      expect(drafts).toHaveLength(1);
      expect(
        await prisma.control_plane_audit_facts.count({
          where: {
            resource_id: drafts[0].id,
            action: 'subscription_policy.drafted',
          },
        }),
      ).toBe(1);
    },
  );

  it('answers a concurrent repeat of one draft with the stored draft', async () => {
    const payload = body();
    const [a, b] = await Promise.all([
      post('/drafts', DRAFTER, payload),
      post('/drafts', DRAFTER, payload),
    ]);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(a.body.id).toBe(b.body.id);
  });
});

describe.each([
  ['platform_default_subscription_policy_drafts', undefined],
  ['subscription_policy_drafts', TENANT],
])('J201 table %s', (table, tenant) => {
  const sql = (statement: string) => prisma.$executeRawUnsafe(statement);
  // The replay server may drop the connection after a refused statement; the
  // ping reconnects, and the reason asserted proves the refusal was the guard's.
  const refused = async (attempt: Promise<unknown>, reason: RegExp) => {
    await expect(attempt).rejects.toThrow(reason);
    await prisma.$queryRaw`SELECT 1`.catch(() => undefined);
  };
  const unpublished = async () => {
    const res = await post(
      '/drafts',
      DRAFTER,
      body(tenant ? { tenant_id: tenant } : {}),
    ).expect(201);
    return res.body.id as string;
  };
  const policy = async (tenantId: string | null) => {
    const row = await prisma.subscription_policies.create({
      data: {
        tenant_id: tenantId,
        policy_version: 100 + ++sequence,
        skew_tolerance_seconds: 1,
        effective_at: new Date(),
        reason: 'fixture',
        approved_by: SECOND,
      },
    });
    return row.id;
  };
  const publish = (id: string, policyId: string) =>
    sql(
      `UPDATE public.${table} SET published_policy_id = '${policyId}', published_by = '${SECOND}', published_at = now() WHERE id = '${id}'`,
    );

  it('keeps terms and drafter immutable and refuses removal', async () => {
    const id = await unpublished();
    const change = /takes one publication and no other change/;
    await refused(
      sql(`UPDATE public.${table} SET reason = 'x' WHERE id = '${id}'`),
      change,
    );
    await refused(
      sql(
        `UPDATE public.${table} SET drafted_by = '${UNNAMED}' WHERE id = '${id}'`,
      ),
      change,
    );
    await refused(
      sql(`DELETE FROM public.${table} WHERE id = '${id}'`),
      /never removed/,
    );
    await refused(sql(`TRUNCATE public.${table}`), /never removed/);
  });

  it('takes a whole publication once, of a policy of its own scope', async () => {
    const id = await unpublished();
    const wrong = await policy(tenant ? null : TENANT);
    const right = await policy(tenant ?? null);
    const later = await policy(tenant ?? null);
    await refused(
      sql(
        `UPDATE public.${table} SET published_at = now(), published_by = '${SECOND}' WHERE id = '${id}'`,
      ),
      /publication_whole|own scope/,
    );
    await refused(publish(id, wrong), /only a policy of its own scope/);
    await expect(publish(id, right)).resolves.toBe(1);
    await refused(publish(id, later), /takes one publication/);
  });

  it('grants the backend role SELECT, INSERT and the publication columns only', async () => {
    const [held] = await prisma.$queryRawUnsafe<Record<string, boolean>[]>(
      `SELECT has_table_privilege('service_role', 'public.${table}', 'SELECT') AS read,
        has_table_privilege('service_role', 'public.${table}', 'INSERT') AS add,
        has_table_privilege('service_role', 'public.${table}', 'UPDATE') AS update_all,
        has_table_privilege('service_role', 'public.${table}', 'DELETE') AS remove,
        has_table_privilege('service_role', 'public.${table}', 'TRUNCATE') AS truncate,
        has_column_privilege('service_role', 'public.${table}', 'published_at', 'UPDATE') AS publication,
        has_column_privilege('service_role', 'public.${table}', 'reason', 'UPDATE') AS terms,
        has_table_privilege('authenticated', 'public.${table}', 'SELECT') AS browser,
        has_table_privilege('anon', 'public.${table}', 'SELECT') AS anonymous`,
    );
    expect(held).toEqual({
      read: true,
      add: true,
      update_all: false,
      remove: false,
      truncate: false,
      publication: true,
      terms: false,
      browser: false,
      anonymous: false,
    });
  });
});

describe('J201 school choices (FR-017)', () => {
  const options = (user: string, actor?: string) => {
    const call = request(app.getHttpServer())
      .get(`${BASE}/school-options?limit=100`)
      .set('x-test-user', user);
    return actor ? call.set('x-test-actor', actor) : call;
  };

  it('answers a granted operator with id and name only', async () => {
    const response = await options(DRAFTER).expect(200);
    expect((response.body as { items: object[] }).items).toContainEqual({
      id: TENANT,
      name: 'Test School',
    });
  });

  it('refuses the unrostered, the ungranted and a support session', async () => {
    await options(UNNAMED).expect(403);
    await options(UNGRANTED).expect(403);
    await options(DRAFTER, SECOND).expect(403);
  });
});
