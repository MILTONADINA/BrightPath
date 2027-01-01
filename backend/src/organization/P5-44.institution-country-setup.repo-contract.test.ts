/**
 * P5-44 the whole way, from a school with no classification, no policy and no
 * country profile: AppModule, every global guard, the real IdempotencyInterceptor
 * and the replayed migration chain. Staff and capability grants go through their
 * product routes. Replaced: who is signed in (SupabaseGuard), the signed
 * operator roster and the search engine. The administrator's and the operators'
 * own grants are seeded, as the platform operator chain issues them.
 */
import { createHash, createHmac, randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { configureApp } from '../app-setup';
import { OPERATOR_ROSTER_SOURCE } from '../auth/role-grants/authority-source.ports';
import {
  INSTALLED_TARGET,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import {
  providerSubject,
  seedRoleLabels,
  signUp,
  startWholeChain,
  type SignedUp,
} from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { MfaBindingStore } from '../auth/web-ceremonies/mfa-binding.store';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { PrismaService } from '../prisma/prisma.service';
import { grantCapability } from '../school-capability-grants/school-capability-grants.lifecycle.helper';
import { SearchService } from '../search/search.service';

jest.setTimeout(300_000);

const env = {
  NODE_ENV: 'test',
  EVENT_FEED_CURSOR_SECRET: 'x'.repeat(40),
  FRONTEND_URL: 'https://portal.brightpath.example',
  ENCRYPTION_KEY: 'x'.repeat(40),
  SUPABASE_URL: 'https://identity.fixture.example',
  SUPABASE_ANON_KEY: 'x'.repeat(40),
  SUPABASE_SERVICE_ROLE_KEY: 'x'.repeat(40),
  SUPABASE_JWT_SECRET: 'x'.repeat(40),
  AUTH_JWKS_VALIDATION: 'dual',
  // A replayed key is a refused insert, which can cost the connection.
  RELEASE_AUTHORITY_PGLITE_MAX_CONNECTIONS: '2',
};

type Actor = {
  id: string;
  tenantId: string | null;
  sessionId: string;
  actorSub?: string;
  /** Signed in through the browser (BFF) session. */
  bff?: boolean;
};

// The browser-session intake is the sign-in this test supplies; every other
// check below it (purpose, window, factor) is the real verifier's.
jest.mock('../auth/bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../auth/bff-request-intake.guard'),
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

const saved = { ...process.env };
let db: Awaited<ReturnType<typeof startWholeChain>>;
let app: INestApplication;
let acting: Actor;
let school: SignedUp;
let sibling: string;
let admin: Actor;
let holder: Actor;
let nobody: Actor;
let owner: Actor;
let author: Actor;
let reviewer: Actor;

const prisma = () => db.prisma;
const DAY = 86_400_000;

async function seedGrant(data: {
  principal: string;
  tenantId: string | null;
  organizationId: string | null;
  role: string;
}): Promise<void> {
  const digest = createHash('sha256').update(randomUUID()).digest('hex');
  await prisma().access_grants.create({
    data: {
      tenant_id: data.tenantId,
      organization_id: data.organizationId,
      scope_kind: data.organizationId ? 'SCHOOL' : 'PLATFORM',
      principal_id: data.principal,
      role: data.role,
      operations: ['platform.tenant.provision'],
      mfa_condition: data.organizationId ? 'NONE' : 'REQUIRED',
      effective_from: new Date(Date.now() - DAY),
      status: 'ACTIVE',
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: digest,
      grant_key: digest,
    },
  });
}

/** A signed-in person with an authenticator; `elevate` proves it. */
async function person(tenantId: string | null): Promise<Actor> {
  const { id, email } = await providerSubject(prisma());
  await prisma()
    .$executeRaw`INSERT INTO public.profiles (id, status, email, tenant_id) VALUES (${id}::uuid, 'active', ${email}, ${tenantId}::uuid) ON CONFLICT (id) DO UPDATE SET status = 'active', tenant_id = ${tenantId}::uuid`;
  if (tenantId)
    await prisma().public_users.create({
      data: {
        id,
        tenant_id: tenantId,
        email,
        first_name: 'Fixture',
        last_name: 'Person',
      },
    });
  return { id, tenantId, sessionId: randomUUID() };
}

async function elevate(
  actor: Actor,
  purpose = 'TENANT_LIFECYCLE',
): Promise<void> {
  const factors = new MfaBindingStore(prisma());
  if ((await factors.active(actor.id)).length === 0) {
    await prisma().mfa_factor_bindings.create({
      data: {
        user_id: actor.id,
        provider_factor_id: randomUUID(),
        status: 'ACTIVE',
        factor_version: 1,
        enrolment_session_id: actor.sessionId,
        enrolment_generation: 1,
        enrolment_handle_digest: 'digest',
        pending_expires_at: new Date(Date.now() + 600_000),
        activated_at: new Date(),
      },
    });
  }
  const [factor] = await factors.active(actor.id);
  // What the request snapshot reads: the provider-owned elevation of this session.
  await prisma()
    .$executeRaw`INSERT INTO auth.mfa_factors (id, user_id, factor_type, status) VALUES (${factor.providerFactorId}::uuid, ${actor.id}::uuid, 'totp', 'verified') ON CONFLICT DO NOTHING`;
  await prisma()
    .$executeRaw`INSERT INTO public.bff_session_principals (user_id, epoch) VALUES (${actor.id}::uuid, 0) ON CONFLICT DO NOTHING`;
  await prisma()
    .$executeRaw`INSERT INTO public.auth_mfa_elevations (subject_user_id, provider_session_id, factor_id, principal_epoch) VALUES (${actor.id}::uuid, ${actor.sessionId}, ${factor.providerFactorId}, 0) ON CONFLICT DO NOTHING`;
  await new SessionElevationStore(prisma()).grant(
    {
      tenantId: actor.tenantId,
      userId: actor.id,
      sessionId: actor.sessionId,
      sessionGeneration: 1,
    } as never,
    (actor.tenantId ? purpose : 'PLATFORM_TENANT_LIFECYCLE') as never,
    { id: factor.providerFactorId, version: factor.factorVersion },
    'PASSWORD_TOTP',
    Date.now() - 1000,
  );
  // The password proof the grant routes ask for, bound to this session.
  if (!actor.tenantId) return;
  await prisma().session_reauth_proofs.createMany({
    skipDuplicates: true,
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.id,
      session_id: actor.sessionId,
      authenticated_at: new Date(),
      method: 'password',
    } as never,
  });
}

const http = () => request(app.getHttpServer());

/** The browser-session store of whoever is signed in; a real step-up verifier. */
function browserSessions() {
  return {
    context: {
      policy: { sessionHandle: () => 'handle' },
      store: {
        load: () =>
          Promise.resolve({
            binding: {
              userId: acting.id,
              tenantId: acting.tenantId,
              sessionId: acting.sessionId,
              generation: 1,
            },
          }),
      },
      crypto: { digestHandle: () => 'digest' },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: new MfaBindingStore(prisma()),
      elevations: new SessionElevationStore(prisma()),
    }),
  };
}

/** HS256 by hand: what the global guards verify before the request snapshot. */
function bearer(actor: Actor): string {
  const seconds = Math.floor(Date.now() / 1000);
  const part = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const input = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({
    sub: actor.id,
    role: 'authenticated',
    session_id: actor.sessionId,
    iat: seconds,
    exp: seconds + 600,
    aud: 'authenticated',
    iss: `${env.SUPABASE_URL}/auth/v1`,
    amr: [{ method: 'password', timestamp: seconds }],
  })}`;
  const mac = createHmac('sha256', env.SUPABASE_JWT_SECRET).update(input);
  return `${input}.${mac.digest('base64url')}`;
}
function send(
  actor: Actor,
  method: 'get' | 'post' | 'put',
  path: string,
  body?: object,
  key: string = randomUUID(),
) {
  acting = actor;
  const call = http()
    [method](`/api/v1/${path}`)
    .set('Authorization', `Bearer ${bearer(actor)}`)
    .set('Idempotency-Key', key);
  return body ? call.send(body) : call;
}

/**
 * The permissions panel's own writer (grantCapability), with every check it
 * makes. The route in front of it answers only a browser session, proved over
 * the real BFF in school-capability-grants.step-up.repo-contract.test.ts.
 */
async function give(
  to: Actor,
  capability: string,
  at = school.organizationId,
): Promise<void> {
  // One step-up serves one school's grants, so the administrator takes one each.
  await elevate(admin, 'ROLE_GRANT');
  await grantCapability(
    prisma(),
    {
      tenantId: school.tenantId,
      principalId: admin.id,
      mfaVerified: true,
      impersonated: false,
    },
    {
      organizationId: at,
      sessionId: admin.sessionId,
      capability,
      personId: to.id,
      intentId: randomUUID(),
      effectiveTo: new Date(Date.now() + 30 * DAY),
      reason: 'Set up duty',
    } as never,
  );
}

const policy = (base = 0, from = '2026-01-01T00:00:00.000Z') => ({
  intent_id: randomUUID(),
  base_version_no: base,
  effective_from: from,
  age: { age_of_majority_years: 18 },
  guardian: {
    minor_requires_guardian: true,
    adult_guardian_access: 'explicit_grant_only',
  },
  calendar: { calendar_ref: 'cal-2026', timezone: 'Africa/Nairobi' },
  grading: { grading_scheme_ref: 'scheme-v1' },
  attendance: {
    attendance_mode: 'daily',
    notify_guardian_of_minor_absence: true,
  },
});

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  Object.assign(process.env, env);
  db = await startWholeChain();
  school = await signUp(prisma());
  // The subscription the school's payment would leave.
  await prisma().tenant_subscription.create({
    data: { tenant_id: school.tenantId, status: 'active' },
  });
  sibling = await prisma().$transaction(async (tx) => {
    const made = await tx.organizations.create({
      data: {
        tenant_id: school.tenantId,
        name: 'Sibling',
        type: 'school',
        is_active: true,
      },
    });
    await tx.schools.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: made.id,
        name: 'Sibling',
        type: 'secondary',
      },
    });
    return made.id;
  });
  owner = {
    id: school.founder,
    tenantId: school.tenantId,
    sessionId: randomUUID(),
    bff: true,
  };
  admin = await person(school.tenantId);
  for (const at of [school.organizationId, sibling])
    await seedGrant({
      principal: admin.id,
      tenantId: school.tenantId,
      organizationId: at,
      role: 'school_administrator',
    });
  holder = await person(school.tenantId);
  nobody = await person(school.tenantId);
  author = await person(null);
  reviewer = await person(null);
  for (const operator of [author, reviewer])
    await seedGrant({
      principal: operator.id,
      tenantId: null,
      organizationId: null,
      role: 'platform_operator',
    });
  const now = Date.now();
  const roster = rosterFixture({
    target: INSTALLED_TARGET,
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + 3_600_000),
    rawEntries: [author, reviewer].map((operator) => ({
      person_id: operator.id,
      capabilities: ['platform.country_profile.publish'],
      effective_from: new Date(now - 60_000).toISOString(),
      expires_at: new Date(now + 3_600_000).toISOString(),
      revoked: false,
    })),
  }).current();
  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue({ current: () => Promise.resolve(roster) })
    .overrideProvider(WEB_CEREMONIES_RUNTIME)
    .useValue(browserSessions())
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        const request = context
          .switchToHttp()
          .getRequest<{ user: object; __bff?: boolean }>();
        request.__bff = acting.bff;
        request.user = {
          sub: acting.id,
          id: acting.id,
          userId: acting.id,
          tenant_id: acting.tenantId,
          sessionId: acting.sessionId,
          actorSub: acting.actorSub,
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ rawBody: true, logger: false });
  configureApp(app, { skipCors: true });
  await app.init();

  // The administrator hires two staff members through the role-grant route.
  await elevate(admin, 'ROLE_GRANT');
  for (const staff of [holder, nobody])
    await send(admin, 'post', 'access/role-grants', {
      intent_id: randomUUID(),
      principal_id: staff.id,
      role: 'teacher',
      organization_id: school.organizationId,
    }).expect(201);
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
  process.env = saved;
});

const institution = (at: string, rest: string) =>
  `organization/institutions/${at}/${rest}`;

const POLICY_DUTIES = [
  'institution_model.policy_version.publish',
  'institution_model.policy_version.read',
  'institution_model.taxonomy_version.append',
  'institution_model.taxonomy_version.read',
];

const policyVersions = () => prisma().institution_policy_versions.count();
const policyDrafts = () => prisma().institution_policy_drafts.count();

/** A second staff member of the school who holds the same duties. */
async function secondHolder(): Promise<Actor> {
  const other = await person(school.tenantId);
  await send(admin, 'post', 'access/role-grants', {
    intent_id: randomUUID(),
    principal_id: other.id,
    role: 'teacher',
    organization_id: school.organizationId,
  }).expect(201);
  for (const capability of POLICY_DUTIES) await give(other, capability);
  await elevate(other);
  return other;
}

/**
 * Runs `during` once, just before a writing transaction begins: the next one,
 * or the one after `skip` earlier transactions of the same request.
 */
function whileWaiting(during: () => Promise<unknown>, skip = 0): () => void {
  const client = db.prisma as unknown as {
    $transaction: (...args: unknown[]) => Promise<unknown>;
  };
  const real = client.$transaction;
  const restore = () => {
    client.$transaction = real;
  };
  let earlier = skip;
  client.$transaction = async (...args) => {
    if (earlier > 0) {
      earlier -= 1;
      return real.apply(client, args);
    }
    restore();
    await during();
    return real.apply(client, args);
  };
  return restore;
}

const endElevation = (actor: Actor) =>
  prisma()
    .$executeRaw`UPDATE public.auth_mfa_elevations SET revoked_at = now() WHERE subject_user_id = ${actor.id}::uuid`;

const draftAt = (at: string) => institution(at, 'policy/drafts');
const publishAt = (at: string) => institution(at, 'policy/publications');
const approve = (draft: { id: string; draft_no: number }) => ({
  intent_id: randomUUID(),
  draft_id: draft.id,
  draft_no: draft.draft_no,
});

describe('institution set-up by stored school grants', () => {
  let second: Actor;

  it('versions a school founded by sign-up from the type chosen there', async () => {
    const rows = await prisma().institution_taxonomy_versions.findMany({
      where: { organization_id: school.organizationId },
    });
    expect(rows).toEqual([
      expect.objectContaining({
        version_no: 1,
        institution_type: 'SECONDARY',
        source: 'school founding',
        tenant_id: school.tenantId,
        created_by: school.founder,
      }),
    ]);
  });

  it('takes two people, and a holder at that school, after the second factor, once', async () => {
    const at = school.organizationId;
    // No grant, and a role label alone.
    await send(holder, 'post', draftAt(at), policy()).expect(403);
    const labelled = await person(school.tenantId);
    await seedRoleLabels(prisma(), labelled.id, school.tenantId, [
      'school_admin',
    ]);
    await elevate(labelled);
    await send(labelled, 'post', draftAt(at), policy()).expect(403);

    for (const capability of POLICY_DUTIES) await give(holder, capability);

    // Without the second factor: refused, nothing written; the same key then works.
    const key = randomUUID();
    const body = policy();
    const refused = await send(holder, 'post', draftAt(at), body, key);
    expect([refused.status, await policyDrafts()]).toEqual([403, 0]);
    expect(refused.body.error.code).toBe('SECURITY.STEP_UP.REQUIRED');
    await elevate(holder);
    const drafted = await send(holder, 'post', draftAt(at), body, key).expect(
      201,
    );
    const draft = drafted.body.data;
    expect(draft.draft_no).toBe(1);
    // The same intent again, and with other content without a fresh key.
    await send(holder, 'post', draftAt(at), body, key).expect(201);
    await send(holder, 'post', draftAt(at), {
      ...body,
      effective_from: '2026-02-01T00:00:00.000Z',
    }).expect(409);
    expect(await policyDrafts()).toBe(1);

    // Never the drafter.
    const own = await send(holder, 'post', publishAt(at), approve(draft));
    expect([own.status, own.body.error.code]).toEqual([
      403,
      'SECURITY.VERSION.SELF_APPROVAL',
    ]);

    second = await secondHolder();
    // Another person cannot take over the intent.
    await send(second, 'post', draftAt(at), body).expect(409);

    // The other person's newer draft: the reviewed number is stale, and the
    // first drafter is still an author of what would be published.
    const newer = await send(
      second,
      'post',
      draftAt(at),
      policy(0, '2026-03-01T00:00:00.000Z'),
    ).expect(201);
    await send(second, 'post', publishAt(at), approve(draft)).expect(409);
    await send(holder, 'post', publishAt(at), approve(newer.body.data)).expect(
      403,
    );
    await send(second, 'post', publishAt(at), approve(newer.body.data)).expect(
      403,
    );
    expect(await policyVersions()).toBe(0);

    const third = await secondHolder();
    const shown = await send(
      third,
      'get',
      institution(at, 'policy/draft'),
    ).expect(200);
    expect(shown.body.data.draft.draft_no).toBe(newer.body.data.draft_no);
    const approval = approve(newer.body.data);
    const publishKey = randomUUID();
    await send(third, 'post', publishAt(at), approval, publishKey).expect(201);
    await send(third, 'post', publishAt(at), approval, publishKey).expect(201);
    await send(third, 'post', publishAt(at), approval).expect(201);
    expect(await policyVersions()).toBe(1);
    const [version] = await prisma().institution_policy_versions.findMany();
    expect(version).toEqual(
      expect.objectContaining({
        drafted_by: second.id,
        created_by: third.id,
        version_no: 1,
      }),
    );
    // A published draft is no longer offered.
    const after = await send(
      third,
      'get',
      institution(at, 'policy/draft'),
    ).expect(200);
    expect(after.body.data.draft).toBeNull();
    // 0 is a base only while no version exists.
    await send(holder, 'post', draftAt(at), policy(0)).expect(409);

    const history = await send(
      holder,
      'get',
      institution(at, 'policy/history'),
    ).expect(200);
    expect(history.body.data.items).toHaveLength(1);
    expect(history.body.data.pagination).toBe('LIVE_KEYSET');

    // Another school, another tenant, no grant, support session.
    await send(holder, 'get', institution(sibling, 'policy/history')).expect(
      403,
    );
    await send(holder, 'post', draftAt(sibling), policy()).expect(403);
    const elsewhere = await signUp(prisma());
    await send(
      holder,
      'post',
      draftAt(elsewhere.organizationId),
      policy(),
    ).expect(403);
    await send(nobody, 'get', institution(at, 'policy/history')).expect(403);
    await send(
      { ...holder, actorSub: nobody.id },
      'post',
      draftAt(at),
      policy(1),
    ).expect(403);

    // A release-restricted runtime answers not enabled.
    process.env.NODE_ENV = 'production';
    try {
      const closed = await send(
        holder,
        'get',
        institution(at, 'policy/history'),
      );
      expect(closed.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    } finally {
      process.env.NODE_ENV = 'test';
    }
  });

  it('reads the grant and second factor again after the lock, and on a replay', async () => {
    const at = school.organizationId;
    const publisher = await secondHolder();
    const made = await send(
      second,
      'post',
      draftAt(at),
      policy(1, '2026-06-01T00:00:00.000Z'),
    ).expect(201);
    const approval = approve(made.body.data);
    const key = randomUUID();

    // The proof runs out while the publication waits.
    let restore = whileWaiting(() => endElevation(publisher));
    const lapsed = await send(publisher, 'post', publishAt(at), approval, key);
    restore();
    expect([lapsed.status, lapsed.body.error.code]).toEqual([
      403,
      'SECURITY.STEP_UP.REQUIRED',
    ]);
    expect(await policyVersions()).toBe(1);

    await elevate(publisher);
    await send(publisher, 'post', publishAt(at), approval, key).expect(201);
    expect(await policyVersions()).toBe(2);

    // The grant ends: the stored answer is not handed out again.
    const withdraw = () =>
      prisma().access_grants.updateMany({
        where: { principal_id: publisher.id },
        data: { status: 'REVOKED' },
      });
    await withdraw();
    const replayed = await send(
      publisher,
      'post',
      publishAt(at),
      approval,
      key,
    );
    expect(replayed.status).toBeGreaterThanOrEqual(403);
    expect(replayed.body.success).toBe(false);

    // The grant ends while a draft waits for the lock.
    const leaver = await secondHolder();
    restore = whileWaiting(() =>
      prisma().access_grants.updateMany({
        where: { principal_id: leaver.id },
        data: { status: 'REVOKED' },
      }),
    );
    const before = await policyDrafts();
    await send(
      leaver,
      'post',
      draftAt(at),
      policy(2, '2026-09-01T00:00:00.000Z'),
    ).expect(403);
    restore();
    expect(await policyDrafts()).toBe(before);
  });

  it('keeps the legacy creation retired, and takes two people to classify a campus', async () => {
    const body = {
      intent_id: randomUUID(),
      name: 'Second Campus',
      institution_type: 'SECONDARY',
      institution_level: 'secondary',
    };
    await elevate(owner);
    const retired = await send(
      owner,
      'post',
      'organization/institutions',
      body,
    );
    expect(retired.body.error.code).toBe('PLATFORM.OPERATION.RETIRED');
    // A campus with its first version, as the school-creation writers leave it.
    const campus = await prisma().$transaction(async (tx) => {
      const made = await tx.organizations.create({
        data: {
          tenant_id: school.tenantId,
          name: 'Second Campus',
          type: 'school',
          is_active: true,
        },
      });
      await tx.schools.create({
        data: {
          tenant_id: school.tenantId,
          organization_id: made.id,
          name: 'Second Campus',
          type: 'secondary',
        },
      });
      await tx.institution_taxonomy_versions.create({
        data: {
          tenant_id: school.tenantId,
          organization_id: made.id,
          version_no: 1,
          institution_type: 'SECONDARY',
          operation_id: 'institution_model.taxonomy_version.append',
          intent_id: randomUUID(),
          intent_digest: 'seeded',
          idempotency_key: randomUUID(),
          created_by: school.founder,
        },
      });
      return made.id;
    });

    // The new campus: its administrator, two hires, and duties given there.
    await seedGrant({
      principal: admin.id,
      tenantId: school.tenantId,
      organizationId: campus,
      role: 'school_administrator',
    });
    await elevate(admin, 'ROLE_GRANT');
    for (const staff of [holder, second])
      await send(admin, 'post', 'access/role-grants', {
        intent_id: randomUUID(),
        principal_id: staff.id,
        role: 'teacher',
        organization_id: campus,
      }).expect(201);
    const drafts = institution(campus, 'taxonomy-drafts');
    const publications = institution(campus, 'taxonomy-publications');
    const draft = {
      intent_id: randomUUID(),
      base_version_no: 1,
      institution_type: 'SECONDARY',
    };
    await send(holder, 'post', drafts, draft).expect(403);
    for (const staff of [holder, second])
      for (const cap of ['append', 'read'])
        await give(staff, `institution_model.taxonomy_version.${cap}`, campus);
    await elevate(holder);
    await elevate(second);
    const saved = await send(holder, 'post', drafts, draft).expect(201);
    await send(holder, 'post', publications, approve(saved.body.data)).expect(
      403,
    );
    const shown = await send(
      second,
      'get',
      institution(campus, 'taxonomy-draft'),
    ).expect(200);
    await send(
      second,
      'post',
      publications,
      approve(shown.body.data.draft),
    ).expect(201);
    // A tier the profile has not admitted stays refused (FR-003).
    await send(holder, 'post', drafts, {
      intent_id: randomUUID(),
      base_version_no: 2,
      institution_type: 'UNIVERSITY',
    }).expect(404);
    const listed = await send(
      holder,
      'get',
      institution(campus, 'taxonomy-versions'),
    ).expect(200);
    expect(listed.body.data.items).toHaveLength(2);
    expect(listed.body.data.pagination).toBe('LIVE_KEYSET');
    await send(nobody, 'get', institution(campus, 'taxonomy-versions')).expect(
      403,
    );

    // The sibling has no version at all: 0 opens its first.
    await seedGrant({
      principal: admin.id,
      tenantId: school.tenantId,
      organizationId: sibling,
      role: 'school_administrator',
    }).catch(() => undefined);
    await elevate(admin, 'ROLE_GRANT');
    for (const staff of [holder, second]) {
      await send(admin, 'post', 'access/role-grants', {
        intent_id: randomUUID(),
        principal_id: staff.id,
        role: 'teacher',
        organization_id: sibling,
      }).expect(201);
      await give(staff, 'institution_model.taxonomy_version.append', sibling);
      await elevate(staff);
    }
    const first = await send(
      holder,
      'post',
      institution(sibling, 'taxonomy-drafts'),
      {
        intent_id: randomUUID(),
        base_version_no: 0,
        institution_type: 'PRIMARY',
      },
    ).expect(201);
    await send(
      second,
      'post',
      institution(sibling, 'taxonomy-publications'),
      approve(first.body.data),
    ).expect(201);
  });
});

describe('the owner’s school type takes two people (b0101 AC2)', () => {
  const pick = (actor: Actor, at: string, type: string, key?: string) =>
    send(
      actor,
      'post',
      `organization/school-institution-types/${at}`,
      { intent_id: randomUUID(), institution_type: type, reason: 'Registered' },
      key,
    );
  const versionsAt = (at: string) =>
    prisma().institution_taxonomy_versions.findMany({
      where: { organization_id: at },
    });

  /** A school with no version, and the people given the duty there. */
  async function unclassified(name: string, holders: Actor[]): Promise<string> {
    const made = await prisma().$transaction(async (tx) => {
      const organization = await tx.organizations.create({
        data: {
          tenant_id: school.tenantId,
          name,
          type: 'school',
          is_active: true,
        },
      });
      await tx.schools.create({
        data: {
          tenant_id: school.tenantId,
          organization_id: organization.id,
          name,
          type: 'secondary',
        },
      });
      return organization.id;
    });
    await seedGrant({
      principal: admin.id,
      tenantId: school.tenantId,
      organizationId: made,
      role: 'school_administrator',
    });
    await elevate(admin, 'ROLE_GRANT');
    for (const staff of holders) {
      await send(admin, 'post', 'access/role-grants', {
        intent_id: randomUUID(),
        principal_id: staff.id,
        role: 'teacher',
        organization_id: made,
      }).expect(201);
      for (const cap of ['append', 'read'])
        await give(staff, `institution_model.taxonomy_version.${cap}`, made);
      await elevate(staff);
    }
    return made;
  }

  it('never lets the person who drafted publish, on either route', async () => {
    await elevate(owner);
    const publisher = await secondHolder();
    // The owner also holds the stored publishing grant at the school.
    const at = await unclassified('Third Campus', [owner, publisher]);
    await elevate(owner);

    const drafted = await pick(owner, at, 'SECONDARY').expect(201);
    expect(drafted.body.data.draft_no).toBe(1);
    expect(await versionsAt(at)).toEqual([]);

    const shown = await send(
      owner,
      'get',
      institution(at, 'taxonomy-draft'),
    ).expect(200);
    const approval = approve(shown.body.data.draft);
    const own = await send(
      owner,
      'post',
      institution(at, 'taxonomy-publications'),
      approval,
    );
    expect([own.status, own.body.error.code]).toEqual([
      403,
      'SECURITY.VERSION.SELF_APPROVAL',
    ]);
    expect(await versionsAt(at)).toEqual([]);

    await send(
      publisher,
      'post',
      institution(at, 'taxonomy-publications'),
      approve(shown.body.data.draft),
    ).expect(201);
    expect(await versionsAt(at)).toEqual([
      expect.objectContaining({
        version_no: 1,
        drafted_by: owner.id,
        created_by: publisher.id,
      }),
    ]);
    // Classified now: the owner's pick answers a conflict.
    const again = await pick(owner, at, 'PRIMARY');
    expect([again.status, again.body.error.code]).toEqual([
      409,
      'INSTITUTION.VERSION.CONFLICT',
    ]);

    // The other order: a draft saved on the duty route, then the owner's.
    const next = await unclassified('Fourth Campus', [owner, publisher]);
    await elevate(owner);
    const older = await send(
      owner,
      'post',
      institution(next, 'taxonomy-drafts'),
      {
        intent_id: randomUUID(),
        base_version_no: 0,
        institution_type: 'PRIMARY',
      },
    ).expect(201);
    const theirs = await send(
      publisher,
      'post',
      institution(next, 'taxonomy-drafts'),
      {
        intent_id: randomUUID(),
        base_version_no: 0,
        institution_type: 'SECONDARY',
      },
    ).expect(201);
    // Only the newest draft of the version that was read is published.
    await send(
      publisher,
      'post',
      institution(next, 'taxonomy-publications'),
      approve(older.body.data),
    ).expect(409);
    // The owner drafted since the last publication, so is still an author.
    await send(
      owner,
      'post',
      institution(next, 'taxonomy-publications'),
      approve(theirs.body.data),
    ).expect(403);
    expect(await versionsAt(next)).toEqual([]);
  });

  it('reads the owner’s record and second factor again once the school is locked', async () => {
    await elevate(owner);
    const at = await unclassified('Fifth Campus', []);
    const drafts = () =>
      prisma().institution_taxonomy_drafts.count({
        where: { organization_id: at },
      });
    const key = randomUUID();
    const body = {
      intent_id: key,
      institution_type: 'SECONDARY',
      reason: 'Registered',
    };
    const path = `organization/school-institution-types/${at}`;
    const post = () => send(owner, 'post', path, body, key);
    const ownership = (ended_at: Date | null) =>
      prisma().$transaction(async (tx) => {
        await tx.$executeRawUnsafe(
          'SET LOCAL session_replication_role = replica',
        );
        await tx.tenant_owner_records.updateMany({
          where: { tenant_id: school.tenantId },
          data: { ended_at },
        });
      });
    for (const during of [
      () =>
        prisma().$executeRaw`
        UPDATE public.session_elevations SET revoked_at = now()
         WHERE user_id = ${owner.id}::uuid`,
      () => ownership(new Date()),
    ]) {
      await elevate(owner);
      const restore = whileWaiting(during);
      const lapsed = await post();
      restore();
      expect([lapsed.status, await drafts()]).toEqual([403, 0]);
    }
    await ownership(null);
    await elevate(owner);
    // The refusals held no key: the same request now saves, once.
    await post().expect(201);
    expect(await drafts()).toBe(1);
  });
});

/** The stored, verified record every claim cites; set by the first case below. */
let EVIDENCE = '';
const profile = (status: string) => ({
  version: 1,
  status,
  institution_types: ['secondary'],
  locales: ['en'],
  scripts: ['Latn'],
  direction: 'LTR',
  timezone_policy: {},
  calendar_policy: {},
  rules: {
    phone: {
      rule_id: 'GH-PHONE-1',
      calling_code: '233',
      trunk_prefix: '0',
      national_number_lengths: [9],
      leading_digits: ['2', '5'],
      display_groups: [2, 3, 4],
      example: '+233 24 123 4567',
    },
    address: {
      rule_id: 'GH-ADDRESS-1',
      min_lines: 1,
      max_lines: 6,
      max_line_length: 200,
    },
    name: { rule_id: 'GH-NAME-1', max_length: 1000 },
    label_sets: ['FAMILY_RELATIONSHIP'],
  },
  currencies: ['GHS'],
  device_envelope_ref: EVIDENCE,
  evidence_refs: Object.fromEntries(
    [
      'institution_types',
      'locales',
      'scripts',
      'direction',
      'timezone_policy',
      'calendar_policy',
      'phone_rules',
      'address_rules',
      'name_rules',
      'label_sets',
      'currencies',
      'device_envelope',
    ].map((claim) => [claim, [EVIDENCE]]),
  ),
  intent_id: randomUUID(),
});

describe('country profile: two operators publish, a school holder selects', () => {
  const records = 'platform/country-evidence-records';
  const draftRecord = (over: object = {}) => ({
    intent_id: randomUUID(),
    record_title: 'Ghana statistical service: schools',
    record_source: 'Annual education census, table 3',
    source_date: '2026-03-01',
    ...over,
  });
  const verify = (actor: Actor, id: string, digest: string, key?: string) =>
    send(
      actor,
      'post',
      `${records}/${id}/verification`,
      { intent_id: randomUUID(), content_digest: digest },
      key,
    );
  const put = (actor: Actor, body: object, key?: string) =>
    send(actor, 'put', 'platform/country-profiles/GH', body, key);

  it('takes two operators for an evidence record, and publishes only on verified ones', async () => {
    const count = () => prisma().country_evidence_records.count();
    await send(nobody, 'get', records).expect(403);
    await send(nobody, 'post', records, draftRecord()).expect(403);
    // A school holder and a role label are not the platform duty.
    await elevate(admin);
    await send(admin, 'post', records, draftRecord()).expect(403);
    // Without the second factor: refused, nothing written, the key still free.
    const key = randomUUID();
    const body = draftRecord();
    const noFactor = await send(author, 'post', records, body, key);
    // The platform's session-wide second-factor rule answers first here.
    expect([noFactor.body.error.code, await count()]).toEqual([
      'MFA_REQUIRED',
      0,
    ]);
    await elevate(author);
    const made = await send(author, 'post', records, body, key).expect(201);
    const record = made.body.data;
    expect(record).toMatchObject({ verified: false, drafted_by_me: true });
    await send(author, 'post', records, body).expect(201);
    await send(author, 'post', records, {
      ...body,
      record_title: 'Another title',
    }).expect(409);
    await send(author, 'post', records, {
      ...draftRecord(),
      source_date: '2026-02-30',
    }).expect(400);
    expect(await count()).toBe(1);

    const own = await verify(author, record.id, record.content_digest);
    expect([own.status, own.body.error.code]).toEqual([
      403,
      'SECURITY.VERSION.SELF_APPROVAL',
    ]);

    // The route's write budget is not what is under test here.
    await prisma().$executeRaw`DELETE FROM public.rate_limit`;
    // A support session drafts nothing.
    const support = { ...author, actorSub: nobody.id };
    await send(support, 'post', records, draftRecord()).expect(403);
    // The factor ends while the draft waits: no row, and the key stays free.
    const lateKey = randomUUID();
    const late = draftRecord({ record_title: 'Late record' });
    const lapse = whileWaiting(() => endElevation(author), 1);
    const refused = await send(author, 'post', records, late, lateKey);
    lapse();
    expect([refused.body.error.code, await count()]).toEqual([
      'SECURITY.STEP_UP.REQUIRED',
      1,
    ]);
    await elevate(author);
    await send(author, 'post', records, late, lateKey).expect(201);
    // A stored answer passes the same live read.
    const operator = (status: 'ACTIVE' | 'REVOKED') =>
      prisma().access_grants.updateMany({
        where: { principal_id: author.id, scope_kind: 'PLATFORM' },
        data: { status },
      });
    await operator('REVOKED');
    await send(author, 'post', records, late, lateKey).expect(403);
    await operator('ACTIVE');
    await prisma().$executeRaw`DELETE FROM public.rate_limit`;

    // A proposal may cite it while unverified; publication may not.
    EVIDENCE = record.ref;
    await elevate(reviewer);
    await put(author, profile('PROPOSAL')).expect(200);
    const shown = await send(
      reviewer,
      'get',
      'settings/country-profiles/GH/versions/1',
    ).expect(200);
    expect(shown.body.data.publication_blockers).toContainEqual({
      claim: 'locales',
      problem: 'NOT_VERIFIED',
    });
    const early = await put(reviewer, profile('EVIDENCED'));
    expect([early.status, early.body.error.code]).toEqual([
      422,
      'COUNTRY_PROFILE.VERSION.INVALID',
    ]);
    // A reference no record answers blocks publication too.
    const typed = `docs/evidence/typed.md@sha256:${'b'.repeat(64)}`;
    await put(author, {
      ...profile('PROPOSAL'),
      device_envelope_ref: typed,
    }).expect(200);
    await put(reviewer, {
      ...profile('EVIDENCED'),
      device_envelope_ref: typed,
    }).expect(422);

    // The factor, then the operator grant, ends while the verification waits.
    const at = (actor: Actor) =>
      verify(actor, record.id, record.content_digest);
    await send(reviewer, 'post', `${records}/${record.id}/verification`, {
      intent_id: randomUUID(),
      content_digest: 'c'.repeat(64),
    }).expect(409);
    // One earlier transaction: the guard's record of the roster order.
    let restore = whileWaiting(() => endElevation(reviewer), 1);
    const lapsed = await at(reviewer);
    restore();
    expect(lapsed.body.error.code).toBe('SECURITY.STEP_UP.REQUIRED');
    await elevate(reviewer);
    await at({ ...reviewer, actorSub: nobody.id }).expect(403);
    await prisma().$executeRaw`DELETE FROM public.rate_limit`;
    restore = whileWaiting(
      () =>
        prisma().access_grants.updateMany({
          where: { principal_id: reviewer.id, scope_kind: 'PLATFORM' },
          data: { status: 'REVOKED' },
        }),
      1,
    );
    await at(reviewer).expect(403);
    restore();
    await prisma().access_grants.updateMany({
      where: { principal_id: reviewer.id, scope_kind: 'PLATFORM' },
      data: { status: 'ACTIVE' },
    });
    await prisma().$executeRaw`DELETE FROM public.rate_limit`;
    const done = await at(reviewer).expect(200);
    expect(done.body.data.verified).toBe(true);
    await at(reviewer).expect(409);
    // The verification's intent with other content is refused.
    const stored = await prisma().country_evidence_records.findUniqueOrThrow({
      where: { id: record.id },
    });
    await send(reviewer, 'post', `${records}/${record.id}/verification`, {
      intent_id: stored.verify_intent_id,
      content_digest: 'c'.repeat(64),
    }).expect(409);

    const page = await send(author, 'get', `${records}?limit=1`).expect(200);
    expect(page.body.data.items).toHaveLength(1);
    expect(page.body.data.pagination).toBe('LIVE_KEYSET');
    await send(author, 'get', `${records}?limit=101`).expect(400);

    await put(author, profile('PROPOSAL')).expect(200);
    const clear = await send(
      reviewer,
      'get',
      'settings/country-profiles/GH/versions/1',
    ).expect(200);
    expect(clear.body.data.publication_blockers).toEqual([]);
    await prisma().$executeRaw`DELETE FROM public.rate_limit`;
  });

  it('publishes with two operators and admits a school holder', async () => {
    const stored = () => prisma().country_profile_versions.findMany();
    await elevate(author);
    await put(nobody, profile('PROPOSAL')).expect(403);
    await put(author, profile('PROPOSAL')).expect(200);
    // One operator cannot create an evidenced version alone.
    await put(author, profile('EVIDENCED')).expect(403);

    const key = randomUUID();
    const approval = profile('EVIDENCED');
    await endElevation(reviewer);
    await put(reviewer, approval, key).expect(403);
    await elevate(reviewer);
    // Not what was reviewed.
    await put(reviewer, {
      ...profile('EVIDENCED'),
      currencies: ['KES'],
    }).expect(409);

    // The proof, then the grant, ends while the write waits for its lock. Two
    // earlier transactions record the roster order: the guard's and the
    // service's pre-check. The third is the writing one.
    let restore = whileWaiting(() => endElevation(reviewer), 2);
    const lapsed = await put(reviewer, approval, key);
    restore();
    expect([lapsed.status, lapsed.body.error.code]).toEqual([
      403,
      'SECURITY.STEP_UP.REQUIRED',
    ]);
    await elevate(reviewer);
    const operatorGrant = (status: 'ACTIVE' | 'REVOKED') =>
      prisma().access_grants.updateMany({
        where: { principal_id: reviewer.id, scope_kind: 'PLATFORM' },
        data: { status },
      });
    restore = whileWaiting(() => operatorGrant('REVOKED'), 2);
    const revoked = await put(reviewer, approval, key);
    restore();
    expect(revoked.status).toBe(403);
    await operatorGrant('ACTIVE');
    // The route's write budget is not what is under test here.
    await prisma().$executeRaw`DELETE FROM public.rate_limit`;
    expect((await stored()).map((row) => row.status)).toEqual(['PROPOSAL']);
    // A support session publishes nothing.
    await put({ ...reviewer, actorSub: nobody.id }, approval).expect(403);

    await put(reviewer, approval, key).expect(200);
    expect((await stored()).map((row) => row.status)).toEqual(['EVIDENCED']);

    const choose = {
      country_code: 'GH',
      version: 1,
      intent_id: randomUUID(),
    };
    const selectKey = randomUUID();
    const fresh = await person(school.tenantId);
    await send(admin, 'post', 'access/role-grants', {
      intent_id: randomUUID(),
      principal_id: fresh.id,
      role: 'teacher',
      organization_id: school.organizationId,
    }).expect(201);
    await send(fresh, 'put', 'settings/country-profile', choose).expect(403);
    await give(fresh, 'settings.country_profile.select');
    await give(fresh, 'settings.labels.manage');
    await send(
      fresh,
      'put',
      'settings/country-profile',
      choose,
      selectKey,
    ).expect(403);
    await elevate(fresh);
    await send(
      fresh,
      'put',
      'settings/country-profile',
      choose,
      selectKey,
    ).expect(200);

    const read = await send(fresh, 'get', 'settings/country-profile').expect(
      200,
    );
    expect(read.body.data.selection.country_code).toBe('GH');
    // The two school reads with no capability guard: the school is resolved
    // from the caller's own stored rows.
    const check = { kind: 'PHONE', value: '0240000000' };
    const own = await send(
      fresh,
      'post',
      'settings/locale/validate-contact',
      check,
    );
    expect(own.status).not.toBe(403);
    // Any staff member of the school reads its selection, holding no duty.
    await send(nobody, 'get', 'settings/country-profile').expect(200);
    // A person of the tenant who is staff of no school reads nothing.
    const stranger = await person(school.tenantId);
    await send(stranger, 'get', 'settings/country-profile').expect(404);
    await send(
      stranger,
      'post',
      'settings/locale/validate-contact',
      check,
    ).expect(404);
    const supported = await send(
      { ...fresh, actorSub: nobody.id },
      'get',
      'settings/country-profile',
    );
    expect(supported.status).toBe(403);
    acting = fresh;
    await http()
      .get('/api/v1/settings/country-profile')
      .set('Authorization', `Bearer ${bearer(fresh)}`)
      .set('x-organization-id', sibling)
      .expect(404);
    const labels = {
      label_set: 'FAMILY_RELATIONSHIP',
      values: ['Mother', 'Father', 'NOT_RECORDED'],
      purpose_ref: 'guardian contact order',
      intent_id: randomUUID(),
    };
    await send(fresh, 'put', 'settings/locale/labels', labels).expect(200);
    await send(nobody, 'put', 'settings/locale/labels', labels).expect(403);
    await send(
      { ...fresh, actorSub: nobody.id },
      'put',
      'settings/locale/labels',
      labels,
    ).expect(403);
    acting = fresh;
    await http()
      .put('/api/v1/settings/locale/labels')
      .set('x-organization-id', sibling)
      .set('Idempotency-Key', randomUUID())
      .send({ ...labels, intent_id: randomUUID() })
      .expect(404);
  });
});
