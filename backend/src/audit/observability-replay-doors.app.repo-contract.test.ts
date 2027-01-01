/**
 * Features 55 and 56: who opens the observability and replay routes, one case
 * per permission map, each from an empty school. AppModule with every global
 * guard over the replayed migration chain. API observability (ops.*) is a
 * platform duty: a signed roster entry naming it plus a live platform_operator
 * grant. Callback receipts and replay reconciliation are school duties: a named
 * school grant and no user_roles row. Replaced: the credential intake
 * (SupabaseGuard), the search engine and the signed roster, read through its
 * port. The school grant rows are written in the shape the grant route writes.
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
  startWholeChain,
} from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { ensurePlatformPrincipalMirror } from '../auth/role-grants/platform-principal-mirror.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../search/search.service';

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
      [world.operator, ['ops.signals.read']],
      [reviewer, ['ops.evidence.read']],
      [ungranted, ['ops.evidence.read', 'ops.signals.read']],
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
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue({ current: () => Promise.resolve(roster) })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          ...caller,
          id: caller.sub,
          userId: caller.sub,
        };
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
  caller = { sub, tenant_id: tenant, school: actingAt };
};
const support = (sub: string, tenant: string | null = tenantId): void => {
  caller = { sub, tenant_id: tenant, actorSub: randomUUID() };
};

it('api-provider-observability map, platform duty: a rostered operator with a live platform_operator grant reads; nobody else does', async () => {
  const signals = '/api/v1/ops/signals';
  const evidence = '/api/v1/audit/operation-evidence';
  const status = async (route: string) => (await http().get(route)).status;
  for (const [route, named, other] of [
    [signals, world.operator, reviewer],
    [evidence, reviewer, world.operator],
  ]) {
    as(named, null);
    expect([route, await status(route)]).toEqual([route, 200]);
    // Rostered for the other duty only, on no roster, rostered with no grant.
    for (const refused of [other, unrostered, ungranted]) {
      as(refused, null);
      expect([route, await status(route)]).toEqual([route, 403]);
    }
    as(holder);
    expect([route, await status(route)]).toEqual([route, 403]);
    support(named, null);
    expect([route, await status(route)]).toEqual([route, 403]);
  }
});

it('api-provider-observability map, school duty: a named grant holder reads and reconciles a receipt of their school only', async () => {
  const receipt = randomUUID();
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.provider_operation_contracts
       (provider_operation, contract_version, callback_class, algorithm, replay_window_seconds, payload_max_bytes)
     VALUES ('fixture.collection', 1, 'payment', 'hmac-sha256', 300, 4096)`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.provider_callback_receipts
       (id, tenant_id, organization_id, provider_operation, contract_version, provider_account_ref,
        environment, provider_event_id, raw_body_sha256, key_id, delivery_nonces, duplicate_count,
        received_at, verified_at, state, retained_result, version)
     VALUES ('${receipt}', '${tenantId}', '${school}', 'fixture.collection', 1, 'account-ref-1',
       'sandbox', 'event-1', '${'a'.repeat(64)}', 'key-1', '{}', 0, now(), now(), 'CONFLICT', '{}', 1)`,
  );
  const route = `/api/v1/integrations/callbacks/receipts/${receipt}`;
  await grant(holder, school, 'provider.callback.receipt.read');
  await grant(holder, school, 'provider.callback.reconcile');
  await grant(elsewhere, sibling, 'provider.callback.receipt.read');
  await grant(elsewhere, sibling, 'provider.callback.reconcile');
  const act = () =>
    http()
      .post(`${route}/reconcile`)
      .set('Idempotency-Key', randomUUID())
      .send({
        outcome: 'RECONCILED',
        reason: 'checked against the provider statement',
        base_version: 1,
        intent_id: randomUUID(),
      });

  as(bare);
  expect((await http().get(route)).status).toBe(403);
  expect((await act()).status).toBe(403);
  // Grants at two schools: refused until they act at one that holds it.
  as(elsewhere);
  expect((await http().get(route)).status).toBe(403);
  as(elsewhere, tenantId, school);
  expect((await http().get(route)).status).toBe(403);
  as(elsewhere, tenantId, sibling);
  expect((await http().get(route)).status).toBe(404);
  expect((await act()).status).toBe(404);
  // A role label with no grant opens nothing.
  await prisma.user_roles.create({
    data: {
      user_id: bare,
      tenant_id: tenantId,
      organization_id: school,
      role: 'admin',
    },
  });
  as(bare);
  expect((await http().get(route)).status).toBe(403);
  expect((await act()).status).toBe(403);
  // A grant under a second-factor condition, in a session that proved none.
  await grant(stepper, school, 'provider.callback.receipt.read', 'REQUIRED');
  await grant(stepper, school, 'provider.callback.reconcile', 'REQUIRED');
  as(stepper);
  for (const answer of [await http().get(route), await act()]) {
    expect([answer.status, JSON.stringify(answer.body)]).toEqual([
      403,
      expect.stringContaining('SECURITY.STEP_UP.REQUIRED'),
    ]);
  }
  support(holder);
  expect((await http().get(route)).status).toBe(403);
  expect((await act()).status).toBe(403);
  as(holder);
  expect((await http().get(route)).status).toBe(200);
  const done = await act();
  expect([done.status, done.body.data]).toMatchObject([
    200,
    { state: 'RECONCILED' },
  ]);
});

it('receipt list and acting school: paged, own school only, and a revoked grant ends a stored answer too', async () => {
  const list = '/api/v1/integrations/callbacks/receipts';
  const ids = [randomUUID(), randomUUID(), randomUUID()];
  for (const [index, organization] of [school, school, sibling].entries()) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.provider_callback_receipts
         (id, tenant_id, organization_id, provider_operation, contract_version, provider_account_ref,
          environment, provider_event_id, raw_body_sha256, key_id, delivery_nonces, duplicate_count,
          received_at, verified_at, state, retained_result, version)
       VALUES ('${ids[index]}', '${tenantId}', '${organization}', 'fixture.collection', 1, 'account-ref-1',
         'sandbox', 'list-${index}', '${'a'.repeat(64)}', 'key-1', '{}', 0,
         now() + interval '${index + 1} seconds', now(), 'CONFLICT', '{}', 1)`,
    );
  }
  as(bare);
  expect((await http().get(list)).status).toBe(403);
  support(holder);
  expect((await http().get(list)).status).toBe(403);
  as(holder);
  const first = await http().get(`${list}?limit=1`);
  expect(first.body.data).toMatchObject({
    items: [{ id: ids[1] }],
    pagination: 'LIVE_KEYSET',
  });
  const next = await http().get(
    `${list}?limit=100&cursor=${first.body.data.next_cursor}`,
  );
  const rest = (next.body.data.items as { id: string }[]).map((r) => r.id);
  expect(rest).toContain(ids[0]);
  expect(rest).not.toContain(ids[2]);
  expect((await http().get(`${list}?limit=101`)).status).toBe(400);
  expect((await http().get(`${list}?cursor=bm9wZQ`)).status).toBe(400);
  as(elsewhere, tenantId, sibling);
  const theirs = await http().get(list);
  expect(theirs.body.data.items).toMatchObject([{ id: ids[2] }]);
  // Another tenant's session holds nothing here.
  as(holder, randomUUID());
  expect((await http().get(list)).status).toBe(403);

  as(holder);
  const key = randomUUID();
  const body = {
    outcome: 'REJECTED_LATE',
    reason: 'arrived after the window closed',
    base_version: 1,
    intent_id: key,
  };
  const act = () =>
    http()
      .post(`${list}/${ids[0]}/reconcile`)
      .set('Idempotency-Key', key)
      .send(body);
  expect((await act()).status).toBe(200);
  // The answer is now stored under the key; the live grant is read before it.
  // (The stored answer itself is not asked for again with a live grant: the
  // in-process database drops the connection after a duplicate key.)
  expect(
    await prisma.idempotency_keys.count({
      where: { path: { contains: ids[0] }, status_code: 200 },
    }),
  ).toBe(1);
  await prisma.access_grants.updateMany({
    where: {
      tenant_id: tenantId,
      principal_id: holder,
      operations: { has: 'provider.callback.reconcile' },
    },
    data: { effective_to: new Date(Date.now() - 1_000) },
  });
  expect((await act()).status).toBe(403);
});

it('api-replay map, school duty: a named grant holder reads and reconciles intents of their school only', async () => {
  const effect = randomUUID();
  const intent = randomUUID();
  await prisma.api_replay_external_effects.create({
    data: {
      id: effect,
      tenant_id: tenantId,
      organization_id: school,
      intent_id: intent,
      catalogue_operation_id: 'fixture.effect',
      actor_id: bare,
      provider: 'sandbox',
      state: 'INDETERMINATE',
      headroom_reservation: 'fixture',
    },
  });
  const status = `/api/v1/api-replay/intents/${intent}`;
  const list = '/api/v1/api-replay/effects/indeterminate';
  const reconcile = `/api/v1/api-replay/effects/${effect}/reconcile`;
  // One intent for each person: the same intent from another person is refused.
  const send = () => http().post(reconcile).send({ intent_id: randomUUID() });
  await grant(holder, school, 'api.replay.status.read');
  await grant(elsewhere, sibling, 'api.replay.status.read');
  await grant(elsewhere, sibling, 'api.replay.effect.reconcile');

  as(bare);
  expect((await http().get(status)).status).toBe(403);
  expect((await http().get(list)).status).toBe(403);
  expect((await send()).status).toBe(403);
  as(elsewhere, tenantId, sibling);
  expect((await http().get(status)).status).toBe(404);
  expect((await http().get(list)).body.data).toMatchObject({ items: [] });
  expect((await send()).status).toBe(404);
  support(holder);
  expect((await http().get(status)).status).toBe(403);
  expect((await http().get(list)).status).toBe(403);
  expect((await send()).status).toBe(403);
  as(holder);
  expect((await http().get(status)).body.data).toMatchObject({
    state: 'INDETERMINATE',
    effect_id: effect,
  });
  expect((await http().get(list)).body.data).toMatchObject({
    items: [{ effect_id: effect }],
    pagination: 'LIVE_KEYSET',
  });
  // Reading is one capability and reconciling another.
  expect((await send()).status).toBe(403);
  await grant(holder, school, 'api.replay.effect.reconcile');
  expect([403, 404]).not.toContain((await send()).status);
});
