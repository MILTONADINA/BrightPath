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

const policy = () => ({
  intent_id: randomUUID(),
  base_version_no: null,
  effective_from: '2026-01-01T00:00:00.000Z',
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

describe('institution set-up by stored school grants', () => {
  it('admits only a holder, at that school, after the second factor, once', async () => {
    const at = school.organizationId;
    const versions = () => prisma().institution_policy_versions.count();
    await send(holder, 'put', institution(at, 'policy'), policy()).expect(403);

    for (const capability of [
      'institution_model.policy_version.publish',
      'institution_model.policy_version.read',
      'institution_model.taxonomy_version.append',
      'institution_model.taxonomy_version.read',
    ])
      await give(holder, capability);

    // Without the second factor: refused, nothing written; the same key then works.
    const key = randomUUID();
    const body = policy();
    const refused = await send(
      holder,
      'put',
      institution(at, 'policy'),
      body,
      key,
    );
    expect([refused.status, await versions()]).toEqual([403, 0]);
    await elevate(holder);
    await send(holder, 'put', institution(at, 'policy'), body, key).expect(200);
    expect(await versions()).toBe(1);

    const history = await send(
      holder,
      'get',
      institution(at, 'policy/history'),
    ).expect(200);
    expect(history.body.data.items).toHaveLength(1);

    // Another school, no grant, support session.
    await send(holder, 'get', institution(sibling, 'policy/history')).expect(
      403,
    );
    await send(nobody, 'get', institution(at, 'policy/history')).expect(403);
    await send(
      { ...holder, actorSub: nobody.id },
      'get',
      institution(at, 'policy/history'),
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

  it('lets only the recorded tenant owner create an institution, after step-up', async () => {
    const body = {
      intent_id: randomUUID(),
      name: 'Second Campus',
      institution_type: 'SECONDARY',
      institution_level: 'secondary',
    };
    const key = randomUUID();
    await send(holder, 'post', 'organization/institutions', body).expect(403);
    await send(owner, 'post', 'organization/institutions', body, key).expect(
      403,
    );
    await elevate(owner);
    const made = await send(
      owner,
      'post',
      'organization/institutions',
      body,
      key,
    ).expect(201);

    // The new campus: its administrator, a hire, and two duties given there.
    const campus = made.body.data.organization_id as string;
    await seedGrant({
      principal: admin.id,
      tenantId: school.tenantId,
      organizationId: campus,
      role: 'school_administrator',
    });
    await elevate(admin, 'ROLE_GRANT');
    await send(admin, 'post', 'access/role-grants', {
      intent_id: randomUUID(),
      principal_id: holder.id,
      role: 'teacher',
      organization_id: campus,
    }).expect(201);
    const append = {
      intent_id: randomUUID(),
      base_version_no: 1,
      institution_type: 'SECONDARY',
    };
    const at = institution(campus, 'taxonomy-versions');
    await send(holder, 'post', at, append).expect(403);
    for (const cap of ['append', 'read'])
      await give(holder, `institution_model.taxonomy_version.${cap}`, campus);
    await elevate(holder);
    await send(holder, 'post', at, append).expect(201);
    // A tier the profile has not admitted stays refused (FR-003).
    await send(holder, 'post', at, {
      intent_id: randomUUID(),
      base_version_no: 2,
      institution_type: 'UNIVERSITY',
    }).expect(404);
    const listed = await send(holder, 'get', at).expect(200);
    expect(listed.body.data.items).toHaveLength(2);
    await send(nobody, 'get', at).expect(403);
  });
});

const EVIDENCE = `docs/evidence/fixture.md@sha256:${'a'.repeat(64)}`;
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
  const put = (actor: Actor, body: object, key?: string) =>
    send(actor, 'put', 'platform/country-profiles/GH', body, key);

  it('publishes with two operators and admits a school holder', async () => {
    const stored = () => prisma().country_profile_versions.findMany();
    await elevate(author);
    await put(nobody, profile('PROPOSAL')).expect(403);
    // One operator cannot create an evidenced version alone.
    await put(author, profile('EVIDENCED')).expect(403);
    await put(author, profile('PROPOSAL')).expect(200);
    await put(author, profile('EVIDENCED')).expect(403);

    const key = randomUUID();
    const approval = profile('EVIDENCED');
    await put(reviewer, approval, key).expect(403);
    await elevate(reviewer);
    // Not what was reviewed.
    await put(reviewer, {
      ...profile('EVIDENCED'),
      currencies: ['KES'],
    }).expect(409);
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
