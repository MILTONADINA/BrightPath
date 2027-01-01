/**
 * Feature 94 (b0101 workflow-duties): the workflow duties of a platform
 * operator, and feature 56 replay reconciliation by a school duty holder,
 * through the real routes and guard chains over the replayed migration chain.
 * Replaced: the credential intake, the search engine, the signed roster (read
 * through its port) and the replay provider's status answer.
 */
import { createHash, randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { OPERATOR_ROSTER_SOURCE } from '../auth/role-grants/authority-source.ports';
import {
  INSTALLED_TARGET,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  accept,
  platformInvite,
  provision,
  PROVISIONING_ENV,
  provisioningWorld,
  type ProvisioningWorld,
} from '../auth/role-grants/testing/provisioned-owner.spec-helper';
import {
  providerSubject,
  signUp,
  startWholeChain,
} from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { ensurePlatformPrincipalMirror } from '../auth/role-grants/platform-principal-mirror.helper';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../search/search.service';
import { API_REPLAY_PROVIDER_PORT } from '../common/api-replay/api-replay-effect.ports';
import { WORKFLOW_TRANSITION_IDS } from '../common/workflow-contract/workflow-contract.registry';

jest.setTimeout(300_000);

const ORIGIN = 'https://portal.brightpath.example';
const HOUR = 3_600_000;
const env = {
  NODE_ENV: 'test',
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: ORIGIN,
  BFF_SESSION_ACTIVE_KEY_ID: 'test',
  BFF_SESSION_KEYS: 'test',
  BFF_HANDLE_KEY_TEST: Buffer.alloc(32, 11).toString('base64url'),
  BFF_ENCRYPTION_KEY_TEST: Buffer.alloc(32, 12).toString('base64url'),
  BFF_SUBJECT_REFERENCE_KEY: Buffer.alloc(32, 13).toString('base64url'),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_SETUP_LINK_SECONDS: '3600',
  EVENT_FEED_CURSOR_SECRET: 'x'.repeat(40),
  FRONTEND_URL: ORIGIN,
  ENCRYPTION_KEY: 'x'.repeat(40),
  SUPABASE_URL: 'https://identity.fixture.example',
  SUPABASE_ANON_KEY: 'x'.repeat(40),
  SUPABASE_SERVICE_ROLE_KEY: 'x'.repeat(40),
  SUPABASE_JWT_SECRET: 'x'.repeat(40),
  // One test asks a route several times within a second.
  THROTTLE_SHORT: '100',
};

interface Caller {
  school?: string;
  sub: string;
  tenant_id: string | null;
  actorSub?: string;
  sessionId?: string;
}

const saved = { ...process.env };
let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let world: ProvisioningWorld;
let caller: Caller = { sub: '', tenant_id: null };
let tenantId = '';
let school = '';
let sibling = '';
/** Accepted school administrators: role grants, no label, no named grant. */
let holder = '';
let bare = '';
let elsewhere = '';
/** Holds both receipt grants under a second-factor condition. */
let stepper = '';
/** On the roster, naming the duties, with no platform_operator grant. */
let ungranted = '';
/** Live platform_operator grant, rostered for the evidence read only. */
let reviewer = '';
/** Live platform_operator grant, on no roster entry. */
let unrostered = '';
/** The tenant's accepted owner. */
let owner = '';
let ownerTenant = '';
/** Runs between a route's own check and its write. */
let meanwhile: (() => Promise<unknown>) | null = null;
const interrupt = async () => {
  const act = meanwhile;
  meanwhile = null;
  await act?.();
};
let rosterGone = false;
/** The second-factor session of each person who has one. */
const sessions = new Map<string, string>();

const WORKFLOW_DUTIES = [
  'workflow.outcome_admission.evaluate',
  'workflow.outcome_admission.read',
  'workflow.transition_record.read',
];

async function secondFactor(person: string): Promise<void> {
  const factor = randomUUID();
  const session = randomUUID();
  await prisma.$executeRawUnsafe(
    `INSERT INTO auth.mfa_factors (id, user_id, factor_type, status) VALUES ('${factor}', '${person}', 'totp', 'verified')`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.bff_session_principals (user_id, epoch) VALUES ('${person}', 0) ON CONFLICT DO NOTHING`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.auth_mfa_elevations (subject_user_id, provider_session_id, factor_id, principal_epoch)
     SELECT '${person}', '${session}', '${factor}', epoch
       FROM public.bff_session_principals WHERE user_id = '${person}'`,
  );
  sessions.set(person, session);
}

/** A named school capability, the row the grant route writes. */
async function grant(
  person: string,
  organizationId: string,
  capability: string,
  mfaCondition: 'NONE' | 'REQUIRED' = 'NONE',
): Promise<void> {
  await prisma.access_grants.create({
    data: {
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      organization_id: organizationId,
      principal_id: person,
      operations: [capability],
      mfa_condition: mfaCondition,
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 60_000),
      granted_by: world.operator,
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: createHash('sha256')
        .update(`${person}:${organizationId}:${capability}`)
        .digest('hex'),
    },
  });
}

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  Object.assign(process.env, PROVISIONING_ENV, env);
  db = await startWholeChain();
  prisma = db.prisma;
  world = await provisioningWorld(prisma);
  const tenant = await provision(
    world,
    `owner-${randomUUID()}@fixture.example`,
  );
  tenantId = tenant.tenantId;
  school = tenant.organizationId;
  const founded = await signUp(prisma);
  owner = founded.founder;
  ownerTenant = founded.tenantId;
  const member = async () => {
    const email = `staff-${randomUUID()}@fixture.example`;
    return accept(world, await platformInvite(world, tenant, email), email);
  };
  holder = await member();
  bare = await member();
  elsewhere = await member();
  stepper = await member();
  sibling = await prisma.$transaction(async (tx) => {
    const made = await tx.organizations.create({
      data: { tenant_id: tenantId, name: 'Sibling', type: 'school' },
    });
    await tx.schools.create({
      data: { tenant_id: tenantId, organization_id: made.id, name: 'Sibling' },
    });
    return made.id;
  });
  // A grant counts only for a staff member of that school.
  await prisma.access_grants.create({
    data: {
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      organization_id: sibling,
      principal_id: elsewhere,
      role: 'teacher',
      operations: [...ROLE_CAPABILITIES.teacher],
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 60_000),
      granted_by: world.operator,
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: createHash('sha256').update('sibling-member').digest('hex'),
    },
  });
  ungranted = (await providerSubject(prisma)).id;
  const bootstrapped = await prisma.access_grants.findFirstOrThrow({
    where: { tenant_id: null, principal_id: world.operator },
  });
  const operatorWithGrant = async (label: string) => {
    const person = await providerSubject(prisma);
    await prisma.profiles.create({
      data: {
        id: person.id,
        email: person.email,
        full_name: 'Fixture Person',
        status: 'active',
      },
    });
    await prisma.$transaction((tx) =>
      ensurePlatformPrincipalMirror(tx, person.id),
    );
    await prisma.access_grants.create({
      data: {
        scope_kind: 'PLATFORM',
        principal_id: person.id,
        role: 'platform_operator',
        operations: bootstrapped.operations,
        mfa_condition: bootstrapped.mfa_condition,
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - 60_000),
        granted_by: world.operator,
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: createHash('sha256').update(label).digest('hex'),
      },
    });
    return person.id;
  };
  reviewer = await operatorWithGrant('reviewer');
  unrostered = await operatorWithGrant('unrostered');
  const now = Date.now();
  const roster = rosterFixture({
    target: INSTALLED_TARGET,
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + HOUR),
    rawEntries: [
      [world.operator, [...WORKFLOW_DUTIES]],
      [reviewer, ['workflow.transition_record.read']],
      [ungranted, [...WORKFLOW_DUTIES]],
    ].map(([person, capabilities]) => ({
      person_id: person,
      capabilities,
      effective_from: new Date(now - 60_000).toISOString(),
      expires_at: new Date(now + HOUR).toISOString(),
      revoked: false,
    })),
  }).current();
  // A read admits only the roster that is exactly the recorded mark.
  const { verifyOperatorRoster } =
    await import('../auth/role-grants/authority-operator-roster.helper');
  const verified = verifyOperatorRoster(await roster, new Date());
  await prisma.platform_operator_roster_marks.create({
    data: { sequence: verified!.sequence, digest: verified!.digest },
  });
  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideProvider(API_REPLAY_PROVIDER_PORT)
    .useValue({
      status: async () => {
        await interrupt();
        return 'CONFIRMED';
      },
    })
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue({
      current: async () => {
        const answer = rosterGone ? null : await roster;
        await interrupt();
        return answer;
      },
    })
    .overrideGuard(SupabaseGuard)
    .useValue({
      async canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest<{ user: object }>();
        req.user = { ...caller, id: caller.sub, userId: caller.sub };
        // As the real intake does: this request's one authorization snapshot.
        await requestAuthorizationSnapshot(prisma, req as never);
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ rawBody: true, logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
  process.env = saved;
  jest.restoreAllMocks();
});

/** The acting school, sent as the portal sends it. */
const http = () => {
  const agent = request.agent(app.getHttpServer());
  if (caller.school) agent.set('x-school-id', caller.school);
  return agent;
};
const as = (
  sub: string,
  tenant: string | null = tenantId,
  actingAt?: string,
): void => {
  caller = {
    sub,
    tenant_id: tenant,
    school: actingAt,
    sessionId: sessions.get(sub),
  };
};
const support = (sub: string, tenant: string | null = tenantId): void => {
  caller = {
    sub,
    tenant_id: tenant,
    actorSub: randomUUID(),
    sessionId: sessions.get(sub),
  };
};

const BASE = '/api/v1/workflow-contract';

const evaluation = (organizationId: string, intentId = randomUUID()) => ({
  intent_id: intentId,
  organization_id: organizationId,
  subject_transition_id: WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH,
});

/** Every route of the three duties, as one person would call them. */
async function statuses(): Promise<number[]> {
  const answers = [
    await http().get(`${BASE}/schools`),
    await http().get(`${BASE}/subjects`),
    await http().post(`${BASE}/admissions/entries`).send(evaluation(school)),
    await http().get(`${BASE}/admissions?organization_id=${school}`),
    await http().get(`${BASE}/transition-records?organization_id=${school}`),
  ];
  return answers.map((a) => a.status);
}
const REFUSED = [403, 403, 403, 403, 403];
const evaluations = () => prisma.workflow_outcome_admissions.count();

it('refuses every workflow route to a role label, a tenant owner, a support session, a missing grant, a missing roster entry and a missing second factor', async () => {
  await prisma.user_roles.create({
    data: { user_id: bare, tenant_id: null, role: 'platform_admin' },
  });
  for (const person of [bare, unrostered, ungranted]) {
    await secondFactor(person);
    as(person, null);
    expect(await statuses()).toEqual(REFUSED);
  }
  await secondFactor(owner);
  as(owner, ownerTenant);
  expect(await statuses()).toEqual(REFUSED);
  // Rostered with a live grant, but this session proved no second factor.
  as(world.operator, null);
  const stepUp = await http()
    .post(`${BASE}/admissions/entries`)
    .send(evaluation(school));
  expect([stepUp.status, JSON.stringify(stepUp.body)]).toEqual([
    403,
    expect.stringContaining('SECURITY.STEP_UP.REQUIRED'),
  ]);
  await secondFactor(world.operator);
  support(world.operator, null);
  expect(await statuses()).toEqual(REFUSED);
  expect(await evaluations()).toBe(0);
});

it('lets a rostered operator pick a school, evaluate a published transition and read it back; the tenant comes from the school', async () => {
  as(world.operator, null);
  const schools = await http().get(`${BASE}/schools?limit=100`);
  expect(schools.status).toBe(200);
  const offered = schools.body.data.data as { organization_id: string }[];
  expect(offered.map((s) => s.organization_id)).toEqual(
    expect.arrayContaining([school, sibling]),
  );
  expect((await http().get(`${BASE}/schools?limit=101`)).status).toBe(400);
  const subjects = await http().get(`${BASE}/subjects?limit=1`);
  expect(subjects.body.data.data).toHaveLength(1);

  const intent = randomUUID();
  const send = (organizationId: string) =>
    http()
      .post(`${BASE}/admissions/entries`)
      .send(evaluation(organizationId, intent));
  const made = await send(school);
  expect([made.status, made.body.data]).toMatchObject([
    201,
    { organization_id: school, reachable: false },
  ]);
  expect((await send(school)).body.data.id).toBe(made.body.data.id);
  // The same intent for another school is another act: refused.
  expect((await send(sibling)).status).toBe(409);
  expect(await evaluations()).toBe(1);
  expect(await prisma.workflow_outcome_admissions.findFirst()).toMatchObject({
    tenant_id: tenantId,
    evaluated_by: world.operator,
  });
  const list = await http().get(`${BASE}/admissions?organization_id=${school}`);
  expect(list.body.data.data).toHaveLength(1);
  const other = await http().get(
    `${BASE}/admissions?organization_id=${sibling}`,
  );
  expect(other.body.data.data).toEqual([]);
  // A school that is not a stored row, and no school at all.
  expect((await send(randomUUID())).status).toBe(403);
  expect((await http().get(`${BASE}/admissions`)).status).toBe(400);
  // Another duty only: the record read, and nothing else.
  await secondFactor(reviewer);
  as(reviewer, null);
  expect(await statuses()).toEqual([200, 403, 403, 403, 200]);
});

it('reads the duty and the second factor again after the lock: either ending during the request writes nothing and leaves the intent free', async () => {
  as(world.operator, null);
  const before = await evaluations();
  const body = evaluation(sibling);
  // With the header, as the portal sends it: a refusal frees the key too.
  const send = () =>
    http()
      .post(`${BASE}/admissions/entries`)
      .set('Idempotency-Key', body.intent_id)
      .send(body);
  meanwhile = () => {
    rosterGone = true;
    return Promise.resolve();
  };
  expect((await send()).status).toBe(403);
  rosterGone = false;
  meanwhile = () =>
    prisma.$executeRawUnsafe(
      `UPDATE public.auth_mfa_elevations SET revoked_at = clock_timestamp() WHERE subject_user_id = '${world.operator}'`,
    );
  const ended = await send();
  expect([ended.status, JSON.stringify(ended.body)]).toEqual([
    403,
    expect.stringContaining('SECURITY.STEP_UP.REQUIRED'),
  ]);
  expect(await evaluations()).toBe(before);
  await secondFactor(world.operator);
  as(world.operator, null);
  const made = await send();
  expect(made.status).toBe(201);
  // The stored answer passes the same live read before it is repeated: the
  // route guard runs before the idempotency layer.
  rosterGone = true;
  expect((await send()).status).toBe(403);
  rosterGone = false;
  // Without the header the handler answers the stored row, after the same read.
  const again = await http().post(`${BASE}/admissions/entries`).send(body);
  expect(again.body.data.id).toBe(made.body.data.id);
  expect(await evaluations()).toBe(before + 1);
});

it('pages the transition records of the picked school only, with no actor or reason', async () => {
  as(world.operator, null);
  for (const [index, organization] of [school, school, sibling].entries()) {
    await prisma.transition_records.create({
      data: {
        tenant_id: tenantId,
        organization_id: organization,
        aggregate_type: 'attendance_policy',
        aggregate_id: randomUUID(),
        transition_id: WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH,
        contract_version: '1',
        base_version: BigInt(0),
        result_version: BigInt(1),
        intent_id: randomUUID(),
        actor_principal_id: holder,
        reason: 'private reason',
        created_at: new Date(Date.now() + index * 1000),
      },
    });
  }
  const route = `${BASE}/transition-records?organization_id=${school}`;
  const first = await http().get(`${route}&limit=1`);
  expect(first.body.data.meta.hasMore).toBe(true);
  const next = await http().get(
    `${route}&limit=1&cursor=${first.body.data.meta.nextCursor}`,
  );
  expect(next.body.data.meta).toMatchObject({ hasMore: false });
  const text = JSON.stringify([first.body, next.body]);
  expect(text).not.toContain('private reason');
  expect(text).not.toContain(holder);
});

it("replay duty: status, list and reconcile are the school holder's; label only, step-up, other school and a reused intent are refused", async () => {
  const effect = async (organizationId: string) =>
    (
      await prisma.api_replay_external_effects.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          intent_id: randomUUID(),
          catalogue_operation_id: 'fixture.effect',
          actor_id: holder,
          provider: 'email',
          state: 'INDETERMINATE',
          headroom_reservation: 'r',
        },
      })
    ).id;
  const [one, two, far] = [
    await effect(school),
    await effect(school),
    await effect(sibling),
  ];
  const list = '/api/v1/api-replay/effects/indeterminate';
  const reconcile = (id: string, intentId: string) =>
    http()
      .post(`/api/v1/api-replay/effects/${id}/reconcile`)
      .set('Idempotency-Key', intentId)
      .send({ intent_id: intentId });
  await prisma.user_roles.create({
    data: {
      user_id: elsewhere,
      tenant_id: tenantId,
      organization_id: school,
      role: 'admin',
    },
  });
  as(elsewhere);
  expect((await http().get(list)).status).toBe(403);
  expect((await reconcile(one, randomUUID())).status).toBe(403);
  await grant(stepper, school, 'api.replay.effect.reconcile', 'REQUIRED');
  as(stepper);
  const stepUp = await reconcile(one, randomUUID());
  expect([stepUp.status, JSON.stringify(stepUp.body)]).toEqual([
    403,
    expect.stringContaining('SECURITY.STEP_UP.REQUIRED'),
  ]);
  await secondFactor(stepper);
  as(stepper);
  const farAnswer = await reconcile(far, randomUUID());
  expect(farAnswer.status).toBe(404);
  // The grant ends while the provider is asked: nothing is recorded.
  meanwhile = () =>
    prisma.access_grants.updateMany({
      where: { principal_id: stepper },
      data: { effective_to: new Date(Date.now() - 1_000) },
    });
  const refused = randomUUID();
  expect((await reconcile(two, refused)).status).toBe(403);
  expect(
    await prisma.api_replay_external_effects.findUnique({ where: { id: two } }),
  ).toMatchObject({ state: 'INDETERMINATE', reconciled_by: null });
  await prisma.access_grants.updateMany({
    where: { principal_id: stepper },
    data: { effective_to: null },
  });
  // The refusal wrote nothing, so the same key and intent are still free.
  expect((await reconcile(one, refused)).status).toBe(200);
  const intent = refused;
  // A repeat of the same act answers the same; the same intent on another
  // effect is refused, also without the header.
  const bare = (id: string) =>
    http()
      .post(`/api/v1/api-replay/effects/${id}/reconcile`)
      .send({ intent_id: intent });
  expect((await bare(one)).body.data).toEqual({ state: 'CONFIRMED' });
  expect((await bare(two)).status).toBe(409);
  support(stepper);
  expect((await reconcile(two, randomUUID())).status).toBe(403);
  await grant(holder, school, 'api.replay.status.read');
  as(holder);
  const rows = await http().get(list);
  expect(
    (rows.body.data.items as { effect_id: string }[]).map((r) => r.effect_id),
  ).toEqual([two]);
  // The read duty alone reconciles nothing.
  expect((await reconcile(two, randomUUID())).status).toBe(403);
});
