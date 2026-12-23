/**
 * Feature 30 FR-080 to FR-086 (AS-CG1 to AS-CG3), on the replayed migration
 * chain: each request is HTTP through the real controller, RecentReauthGuard,
 * validation pipe, step-up verifier, factor and elevation stores and the grant
 * store, and the effect is read back by the FR-072 reader. Stand-ins:
 * SupabaseGuard (it only sets the signed-in principal), the BFF session lookup
 * and the elevation row (granted through the store).
 */
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Logger,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { holdsForbiddenDuty } from '../approver-grants/approver-grants-duty.helper';
import { ApproverGrantsLifecycle } from '../approver-grants/approver-grants-lifecycle.helper';
import { holdsTenantMembership } from '../attendance/attendance-commit-actor/tenant-membership.helper';
import {
  capabilitiesVisibleAt,
  holdsCapability,
} from '../auth/role-grants/school-capability-holding.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { fenceGrants } from '../auth/principal-exit-fence.helper';
import { PrincipalCapabilitiesService } from '../auth/principal-capabilities.service';
import { UnconfiguredGrantNotifier } from '../auth/principal-grant-delivery.helper';
import { PrincipalGrantTransitionsService } from '../auth/principal-grant-transitions.service';
import { createPrismaGrantStore } from '../auth/principal-grant.store';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { MfaBindingStore } from '../auth/web-ceremonies/mfa-binding.store';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { PrismaService } from '../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { SchoolCapabilityGrantsModule } from './school-capability-grants.module';

jest.setTimeout(180_000);

jest.mock('../auth/bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../auth/bff-request-intake.guard'),
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

const READ = 'department.read';
const PREPARE = 'payroll.prepare';
const APPROVE = 'payroll.approve';
const DAY = 86_400_000;

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let factors: MfaBindingStore;
let elevations: SessionElevationStore;
/** The session the BFF would have admitted for the next request. */
let acting = {
  userId: '',
  tenantId: '',
  sessionId: '',
  actorSub: undefined as string | undefined,
  /** False: a Bearer caller, not the browser session. */
  browser: true,
};

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const root = resolve(__dirname, '../../..');
  process.env.MIGRATIONS_DIR = resolve(root, 'supabase/migrations');
  process.env.PGLITE_REPLAY_MODULE = resolve(
    root,
    'scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  prisma = db.prisma;
  factors = new MfaBindingStore(prisma);
  elevations = new SessionElevationStore(prisma);
  const runtime = {
    context: {
      policy: { sessionHandle: () => 'handle' },
      store: {
        load: () =>
          Promise.resolve({
            binding: {
              userId: acting.userId,
              tenantId: acting.tenantId,
              sessionId: acting.sessionId,
              generation: 1,
            },
          }),
      },
      crypto: { digestHandle: () => 'digest' },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: factors,
      elevations,
    }),
  };
  // In the app AuthModule is global and provides the ceremonies runtime.
  class Ceremonies {}
  const module = await Test.createTestingModule({
    imports: [
      {
        module: Ceremonies,
        global: true,
        providers: [{ provide: WEB_CEREMONIES_RUNTIME, useValue: runtime }],
        exports: [WEB_CEREMONIES_RUNTIME],
      },
      SchoolCapabilityGrantsModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        Object.assign(context.switchToHttp().getRequest(), {
          __bff: acting.browser,
          user: {
            sub: acting.userId,
            userId: acting.userId,
            tenant_id: acting.tenantId,
            sessionId: acting.sessionId,
            actorSub: acting.actorSub,
          },
        });
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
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
  await app.close();
  await db.stop();
  jest.restoreAllMocks();
});

/** A person of the tenant who is a member of the given schools. */
async function person(tenantId: string, schools: string[]): Promise<string> {
  const id = randomUUID();
  const email = `${id}@fixture.example`;
  await prisma.$executeRaw`
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (${id}::uuid, ${email}, now())`;
  await prisma.profiles.create({
    data: {
      id,
      tenant_id: tenantId,
      email,
      full_name: 'Fixture Person',
      status: 'active',
    },
  });
  await prisma.public_users.create({
    data: {
      id,
      tenant_id: tenantId,
      email,
      first_name: 'Fixture',
      last_name: 'Person',
    },
  });
  for (const organizationId of schools) {
    await roleGrant(tenantId, organizationId, id, 'teacher');
  }
  return id;
}

const sha = (text: string) => createHash('sha256').update(text).digest('hex');

/** A live staff role grant: what makes a person a member of a school. */
async function roleGrant(
  tenantId: string,
  organizationId: string,
  principalId: string,
  role: 'school_administrator' | 'teacher',
  until: Date | null = null,
  salt = '',
): Promise<void> {
  const key = sha(`${principalId}:${organizationId}:${role}${salt}`);
  await prisma.access_grants.create({
    data: {
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      organization_id: organizationId,
      principal_id: principalId,
      role,
      operations: [...ROLE_CAPABILITIES[role]],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: role === 'teacher' ? 'NONE' : 'REQUIRED',
      effective_from: new Date(Date.now() - DAY),
      effective_to: until,
      status: 'ACTIVE',
      version: 1,
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: key,
      grant_key: key,
    },
  });
}

/** The school-administrator role grant the issuer holds (FR-082). */
async function administratorOf(tenantId: string, organizationId: string) {
  const id = await person(tenantId, []);
  await roleGrant(tenantId, organizationId, id, 'school_administrator');
  return id;
}

/** One tenant with two leaf schools, an administrator and staff. */
async function world() {
  const tenantId = randomUUID();
  await prisma.tenants.create({
    data: {
      id: tenantId,
      name: 'Fixture Group',
      type: 'group',
      slug: `t-${tenantId}`,
      status: 'active',
      country_code: 'KE',
    },
  });
  // A leaf and its one school profile are written in one transaction.
  const school = () =>
    prisma.$transaction(async (tx) => {
      const organization = await tx.organizations.create({
        data: {
          tenant_id: tenantId,
          name: 'Leaf',
          type: 'school',
          is_active: true,
        },
      });
      await tx.schools.create({
        data: {
          tenant_id: tenantId,
          organization_id: organization.id,
          name: 'Leaf',
          type: 'secondary',
        },
      });
      return organization.id;
    });
  const a = await school();
  const b = await school();
  return {
    tenantId,
    a,
    b,
    admin: await administratorOf(tenantId, a),
    staff: await person(tenantId, [a]),
    other: await person(tenantId, [b]),
  };
}
type World = Awaited<ReturnType<typeof world>>;

/** Sign in as this person; `elevated` completes the role-grant step-up. */
async function signIn(
  tenantId: string,
  userId: string,
  elevated = true,
): Promise<void> {
  acting = {
    userId,
    tenantId,
    sessionId: randomUUID(),
    actorSub: undefined,
    browser: true,
  };
  if (!elevated) return;
  if ((await factors.active(userId)).length === 0) {
    await prisma.mfa_factor_bindings.create({
      data: {
        user_id: userId,
        provider_factor_id: randomUUID(),
        status: 'ACTIVE',
        factor_version: 1,
        enrolment_session_id: acting.sessionId,
        enrolment_generation: 1,
        enrolment_handle_digest: 'digest',
        pending_expires_at: new Date(Date.now() + 600_000),
        activated_at: new Date(),
      },
    });
  }
  const [factor] = await factors.active(userId);
  await elevations.grant(
    { tenantId, userId, sessionId: acting.sessionId, sessionGeneration: 1 },
    'ROLE_GRANT',
    { id: factor.providerFactorId, version: factor.factorVersion },
    'PASSWORD_TOTP',
    Date.now() - 1000,
  );
}

async function asAdmin(): Promise<World> {
  const w = await world();
  await signIn(w.tenantId, w.admin);
  return w;
}

const post = (path: string, body: object) =>
  request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', randomUUID())
    .send(body);

const body = (personId: string, over: Record<string, unknown> = {}) => ({
  intent_id: randomUUID(),
  capability: READ,
  person_id: personId,
  effective_to: new Date(Date.now() + 30 * DAY).toISOString(),
  reason: 'Appointed by the head of school',
  ...over,
});

const grant = (
  school: string,
  personId: string,
  over: Record<string, unknown> = {},
) => post(`/access/schools/${school}/capabilities`, body(personId, over));

const withdraw = (school: string, id: string) =>
  post(`/access/schools/${school}/capabilities/${id}/withdrawals`, {
    intent_id: randomUUID(),
    reason: 'Duties changed',
  });

const holds = (
  w: World,
  school: string,
  capability: string,
  personId: string,
  at = new Date(),
  factor = true,
) =>
  holdsCapability(w.tenantId, school, capability, personId, at, prisma, factor);

/** The real exit fence over the person's grants at school A. */
const exit = (w: World) =>
  prisma.$transaction((tx) =>
    fenceGrants(
      createPrismaGrantStore(tx),
      {
        id: randomUUID(),
        tenant_id: w.tenantId,
        organization_id: w.a,
        principal_id: w.staff,
        created_by: w.admin,
      },
      new Date(),
      () => true,
    ),
  );

const namedGrants = (w: World, personId: string) =>
  prisma.access_grants.count({
    where: { tenant_id: w.tenantId, principal_id: personId, role: null },
  });

describe('FR-080 AS-CG1 a granted capability is held at its school only', () => {
  it('201, one row, held at school A and not at school B', async () => {
    const w = await asAdmin();
    const response = await grant(w.a, w.staff);
    expect([response.status, response.body]).toMatchObject([
      201,
      { capability: READ, person_id: w.staff, state: 'ACTIVE' },
    ]);
    await expect(holds(w, w.a, READ, w.staff)).resolves.toBe(true);
    await expect(holds(w, w.b, READ, w.staff)).resolves.toBe(false);
    await expect(namedGrants(w, w.staff)).resolves.toBe(1);
  });

  it('FR-081 the row carries the catalogue second factor', async () => {
    const w = await asAdmin();
    await grant(w.a, w.staff, { capability: PREPARE }).expect(201);
    await expect(
      holds(w, w.a, PREPARE, w.staff, new Date(), false),
    ).rejects.toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
    await expect(holds(w, w.a, PREPARE, w.staff)).resolves.toBe(true);
  });

  it('an id written in capitals reads back the same person', async () => {
    const w = await asAdmin();
    await grant(w.a, w.staff.toUpperCase()).expect(201);
    await expect(holds(w, w.a, READ, w.staff)).resolves.toBe(true);
  });
});

describe('FR-082 to FR-084 AS-CG2 what is refused and writes nothing', () => {
  it.each([
    ['to oneself', (w: World) => grant(w.a, w.admin), 403],
    ['to a person not in that school', (w: World) => grant(w.a, w.other), 403],
    ['for school B by A', (w: World) => grant(w.b, w.other), 403],
    [
      'a tenant-wide scope',
      (w: World) => grant(w.a, w.staff, { scope_kind: 'TENANT' }),
      400,
    ],
    [
      'an unlisted capability',
      (w: World) => grant(w.a, w.staff, { capability: 'access.grant.issue' }),
      400,
    ],
    [
      'a window without an end',
      (w: World) => grant(w.a, w.staff, { effective_to: undefined }),
      400,
    ],
    [
      'a start in the past',
      (w: World) =>
        grant(w.a, w.staff, {
          effective_from: new Date(Date.now() - DAY).toISOString(),
        }),
      409,
    ],
  ])('%s', async (_name, send, status) => {
    const w = await asAdmin();
    const response = await send(w);
    expect(response.status).toBe(status);
    for (const id of [w.admin, w.staff, w.other]) {
      await expect(namedGrants(w, id)).resolves.toBe(0);
    }
  });

  it('to a person with only a role label row at the school', async () => {
    const w = await asAdmin();
    const labelled = await person(w.tenantId, []);
    await prisma.user_roles.create({
      data: {
        user_id: labelled,
        tenant_id: w.tenantId,
        organization_id: w.a,
        role: 'teacher',
      },
    });
    await grant(w.a, labelled).expect(403);
    await expect(namedGrants(w, labelled)).resolves.toBe(0);
  });

  it('without the role-grant step-up', async () => {
    const w = await world();
    await signIn(w.tenantId, w.admin, false);
    await grant(w.a, w.staff).expect(403);
    await expect(namedGrants(w, w.staff)).resolves.toBe(0);
  });

  it('by an impersonated session', async () => {
    const w = await asAdmin();
    acting.actorSub = randomUUID();
    await grant(w.a, w.staff).expect(403);
    await expect(namedGrants(w, w.staff)).resolves.toBe(0);
  });

  it('by a member who is not an administrator', async () => {
    const w = await world();
    await signIn(w.tenantId, w.staff);
    await grant(w.a, w.admin).expect(403);
    await expect(namedGrants(w, w.admin)).resolves.toBe(0);
  });

  it.each([
    [PREPARE, APPROVE],
    [APPROVE, PREPARE],
  ])('holding %s, a grant of %s', async (first, second) => {
    const w = await asAdmin();
    await grant(w.a, w.staff, { capability: first }).expect(201);
    const response = await grant(w.a, w.staff, { capability: second });
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(response.body)).toContain('DUTY');
    await expect(namedGrants(w, w.staff)).resolves.toBe(1);
  });

  it('a second live grant of the same capability', async () => {
    const w = await asAdmin();
    await grant(w.a, w.staff).expect(201);
    await grant(w.a, w.staff).expect(409);
    await expect(namedGrants(w, w.staff)).resolves.toBe(1);
  });

  it('FR-085 a changed request under one intent', async () => {
    const w = await asAdmin();
    const intent = randomUUID();
    const first = await grant(w.a, w.staff, { intent_id: intent }).expect(201);
    const fixed = first.body.effective_to;
    await grant(w.a, w.staff, {
      intent_id: intent,
      capability: PREPARE,
      effective_to: fixed,
    }).expect(409);
    await expect(namedGrants(w, w.staff)).resolves.toBe(1);
  });
});

describe('FR-081 the generic issue route cannot write a capability', () => {
  it('refuses the id before any read and stores nothing', async () => {
    const w = await world();
    const generic = new PrincipalCapabilitiesService(
      prisma,
      new UnconfiguredGrantNotifier(),
    );
    await expect(
      generic.issue(
        {
          tenantId: w.tenantId,
          principalId: w.admin,
          mfaVerified: true,
          impersonated: false,
        },
        {
          intent_id: randomUUID(),
          principal_id: w.staff,
          scope_kind: 'SCHOOL',
          organization_id: w.a,
          operations: [READ],
          mfa_condition: 'NONE',
          delegable: false,
          grantor_authority_stamp: 'none',
        },
      ),
    ).rejects.toMatchObject({
      response: { code: 'ACCESS.OPERATION.UNKNOWN' },
    });
    await expect(namedGrants(w, w.staff)).resolves.toBe(0);
  });
});

describe('FR-085 AS-CG3 an ended grant is gone and its history stays', () => {
  it('withdrawal: not held, revocation appended, grant row unchanged', async () => {
    const w = await asAdmin();
    const made = await grant(w.a, w.staff).expect(201);
    const row = () =>
      prisma.access_grants.findFirst({
        where: { id: made.body.id, tenant_id: w.tenantId },
      });
    const before = await row();
    const ended = await withdraw(w.a, made.body.id);
    expect([ended.status, ended.body]).toMatchObject([
      201,
      { state: 'WITHDRAWN', withdrawal_reason: 'Duties changed' },
    ]);
    await expect(holds(w, w.a, READ, w.staff)).resolves.toBe(false);
    await expect(row()).resolves.toEqual(before);
    await expect(
      prisma.access_grant_events.count({
        where: { grant_id: made.body.id, tenant_id: w.tenantId },
      }),
    ).resolves.toBe(2);
    await withdraw(w.a, made.body.id).expect(409);
    await grant(w.a, w.staff).expect(201);
    await expect(holds(w, w.a, READ, w.staff)).resolves.toBe(true);
  });

  it('nobody withdraws their own grant', async () => {
    const w = await asAdmin();
    const second = await administratorOf(w.tenantId, w.a);
    await signIn(w.tenantId, second);
    const made = await grant(w.a, w.admin).expect(201);
    await signIn(w.tenantId, w.admin);
    await withdraw(w.a, made.body.id).expect(403);
    await expect(holds(w, w.a, READ, w.admin)).resolves.toBe(true);
  });

  it('the end of the window: not held', async () => {
    const w = await asAdmin();
    await grant(w.a, w.staff).expect(201);
    await expect(
      holds(w, w.a, READ, w.staff, new Date(Date.now() + 31 * DAY)),
    ).resolves.toBe(false);
  });

  it('payroll recovery ends at exit like every named grant and stays ended', async () => {
    const w = await asAdmin();
    const made = await grant(w.a, w.staff, {
      capability: 'payroll.recovery',
    }).expect(201);
    await exit(w);
    await expect(
      prisma.access_grants.findFirst({
        where: { id: made.body.id, tenant_id: w.tenantId },
        select: { status: true },
      }),
    ).resolves.toEqual({ status: 'REVOKED' });
    // Rejoining does not bring it back.
    await prisma.access_grants.updateMany({
      where: { tenant_id: w.tenantId, principal_id: w.staff, role: 'teacher' },
      data: { status: 'ACTIVE', effective_to: null },
    });
    await expect(holds(w, w.a, 'payroll.recovery', w.staff)).resolves.toBe(
      false,
    );
  });

  it('no generic route acts on a capability grant', async () => {
    const w = await asAdmin();
    const made = await grant(w.a, w.staff).expect(201);
    // An actor who may revoke delegable grants at this school.
    const revoker = await person(w.tenantId, []);
    await prisma.access_grants.create({
      data: {
        tenant_id: w.tenantId,
        scope_kind: 'SCHOOL',
        organization_id: w.a,
        principal_id: revoker,
        operations: ['access.grant.issue', 'access.grant.revoke'],
        purposes: [],
        forbidden_purposes: [],
        delegable: true,
        mfa_condition: 'NONE',
        effective_from: new Date(Date.now() - DAY),
        status: 'ACTIVE',
        version: 1,
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: sha(revoker),
        grant_key: sha(`${revoker}:revoker`),
      },
    });
    const generic = new PrincipalGrantTransitionsService(
      new PrincipalCapabilitiesService(prisma, new UnconfiguredGrantNotifier()),
    );
    await expect(
      generic.revoke(
        {
          tenantId: w.tenantId,
          principalId: revoker,
          mfaVerified: true,
          impersonated: false,
        },
        made.body.id,
        { intent_id: randomUUID(), expected_version: 1 },
      ),
    ).rejects.toMatchObject({
      response: { code: 'ACCESS.GRANT.CEILING_EXCEEDED' },
    });
    await expect(holds(w, w.a, READ, w.staff)).resolves.toBe(true);
  });

  it('a scheduled exit ends the live and the scheduled grant', async () => {
    const w = await asAdmin();
    await grant(w.a, w.staff).expect(201);
    await grant(w.a, w.staff, {
      capability: PREPARE,
      effective_from: new Date(Date.now() + DAY).toISOString(),
    }).expect(201);
    await prisma.$transaction((tx) =>
      fenceGrants(
        createPrismaGrantStore(tx),
        {
          id: randomUUID(),
          tenant_id: w.tenantId,
          organization_id: w.a,
          principal_id: w.staff,
          created_by: w.admin,
        },
        new Date(),
        () => true,
      ),
    );
    await expect(holds(w, w.a, READ, w.staff)).resolves.toBe(false);
    await expect(
      holds(w, w.a, PREPARE, w.staff, new Date(Date.now() + 2 * DAY)),
    ).resolves.toBe(false);
    // The exit ends the role grant too, so the capability rows are read
    // themselves: each is ended by the store and stays in history.
    const rows = await prisma.access_grants.findMany({
      where: { tenant_id: w.tenantId, principal_id: w.staff, role: null },
      take: 10,
    });
    expect(rows.map((row) => row.status)).toEqual(['REVOKED', 'REVOKED']);
    // A row the exit ended cannot be withdrawn again.
    await withdraw(w.a, rows[0].id).expect(409);
  });
});

const until = (days: number) => new Date(Date.now() + days * DAY).toISOString();

/** An issuer whose administrator appointments at school A end at these. */
async function appointedUntil(w: World, ...ends: Date[]): Promise<void> {
  const issuer = await person(w.tenantId, []);
  for (const [index, end] of ends.entries()) {
    await roleGrant(
      w.tenantId,
      w.a,
      issuer,
      'school_administrator',
      end,
      `:${index}`,
    );
  }
  await signIn(w.tenantId, issuer);
}

const refusedWindow = [409, 'CAPABILITY_GRANT_WINDOW_INVALID'];
const answer = (response: { status: number; body: { code?: string } }) => [
  response.status,
  response.body.code,
];

/** The ids feature 30 FR-088 lists: the addendum's. */
const addendumIds = (): string[] => {
  const line = readFileSync(
    resolve(
      __dirname,
      '../../../features/feature-30-principal-capabilities.md',
    ),
    'utf8',
  )
    .split('\n')
    .find((text) => text.startsWith('- **FR-088'));
  return [
    ...String(line)
      .split('Listed (')[1]
      .matchAll(/`([^`]+)`/g),
  ].map((match) => match[1]);
};

describe('FR-088 each addendum capability is grantable at its school only', () => {
  it('201 at the school; refused at another school and another tenant', async () => {
    const w = await asAdmin();
    const foreign = await world();
    const ids = addendumIds();
    expect(ids.length).toBeGreaterThan(50);
    const answers: unknown[] = [];
    for (const capability of ids) {
      const member = await person(w.tenantId, [w.a]);
      const own = await grant(w.a, member, { capability });
      const sibling = await grant(w.b, w.other, { capability });
      const other = await grant(foreign.a, foreign.staff, { capability });
      const held = await holds(w, w.a, capability, member);
      const elsewhere = await holds(w, w.b, capability, member);
      answers.push([
        capability,
        own.status,
        sibling.status,
        other.status,
        held,
        elsewhere,
      ]);
    }
    expect(answers).toEqual(ids.map((id) => [id, 201, 403, 404, true, false]));
    await expect(
      prisma.access_grants.count({
        where: { tenant_id: foreign.tenantId, role: null },
      }),
    ).resolves.toBe(0);
  });
});

describe('FR-089 a retired id is withdrawable and held nowhere', () => {
  const RETIRED = 'privacy.erasure.approve';

  /** A grant issued while the id was still listed. */
  async function stored() {
    const w = await asAdmin();
    await namedRow(w, w.staff, RETIRED);
    const row = await prisma.access_grants.findFirstOrThrow({
      where: { tenant_id: w.tenantId, principal_id: w.staff, role: null },
    });
    return { w, row };
  }

  it('the reader, the projection and the school read all answer no', async () => {
    const { w } = await stored();
    await expect(holds(w, w.a, RETIRED, w.staff)).resolves.toBe(false);
    await expect(
      capabilitiesVisibleAt(w.tenantId, w.a, w.staff, new Date(), prisma),
    ).resolves.not.toContain(RETIRED);
    await expect(
      schoolsHolding(w.tenantId, w.staff, RETIRED, new Date(), prisma, true),
    ).resolves.toEqual([]);
  });

  it('is never issued again', async () => {
    const w = await asAdmin();
    await grant(w.a, w.staff, { capability: RETIRED }).expect(400);
    await expect(namedGrants(w, w.staff)).resolves.toBe(0);
  });

  it('is withdrawn through the route, once', async () => {
    const { w, row } = await stored();
    await withdraw(w.a, row.id).expect(201);
    await expect(
      prisma.access_grant_revocations.count({ where: { grant_id: row.id } }),
    ).resolves.toBe(1);
  });

  it('still refuses an id that was never listed', async () => {
    const w = await asAdmin();
    await namedRow(w, w.staff, 'fixture.never.listed');
    const row = await prisma.access_grants.findFirstOrThrow({
      where: { tenant_id: w.tenantId, principal_id: w.staff, role: null },
    });
    const response = await withdraw(w.a, row.id);
    expect(answer(response)).toEqual([403, 'CAPABILITY_GRANT_NOT_FOUND']);
  });
});

describe('FR-081 the window has a maximum', () => {
  it.each([until(367), '9999-12-31T00:00:00.000Z'])(
    'refuses an end at %s and writes nothing',
    async (end) => {
      const w = await asAdmin();
      const response = await grant(w.a, w.staff, { effective_to: end });
      expect(answer(response)).toEqual(refusedWindow);
      await expect(namedGrants(w, w.staff)).resolves.toBe(0);
    },
  );

  it('admits an end inside 366 days', async () => {
    const w = await asAdmin();
    await grant(w.a, w.staff, { effective_to: until(365) }).expect(201);
  });

  it("refuses one second past the issuer's appointment end", async () => {
    const w = await world();
    const end = new Date(until(10));
    await appointedUntil(w, end);
    const response = await grant(w.a, w.staff, {
      effective_to: new Date(end.getTime() + 1000).toISOString(),
    });
    expect(answer(response)).toEqual(refusedWindow);
    await expect(namedGrants(w, w.staff)).resolves.toBe(0);
  });

  it("admits an end exactly at the issuer's appointment end", async () => {
    const w = await world();
    const end = new Date(until(10));
    await appointedUntil(w, end);
    await grant(w.a, w.staff, { effective_to: end.toISOString() }).expect(201);
  });

  it('lets the later of two live appointments govern', async () => {
    const w = await world();
    const later = new Date(until(20));
    await appointedUntil(w, new Date(until(10)), later);
    await grant(w.a, w.staff, { effective_to: later.toISOString() }).expect(
      201,
    );
    const response = await grant(w.a, w.staff, {
      capability: PREPARE,
      effective_to: new Date(later.getTime() + 1000).toISOString(),
    });
    expect(answer(response)).toEqual(refusedWindow);
  });
});

describe('FR-086 the step-up serves one school and carries a second factor', () => {
  it('one step-up does not serve a second school; a new one does', async () => {
    const w = await world();
    const both = await administratorOf(w.tenantId, w.a);
    await roleGrant(w.tenantId, w.b, both, 'school_administrator');
    await signIn(w.tenantId, both);
    await grant(w.a, w.staff).expect(201);
    const response = await grant(w.b, w.other);
    expect([response.status, response.body.code]).toEqual([
      403,
      'CAPABILITY_GRANT_STEP_UP_SCHOOL',
    ]);
    await expect(namedGrants(w, w.other)).resolves.toBe(0);
    await grant(w.a, w.staff, { capability: PREPARE }).expect(201);
    await signIn(w.tenantId, both);
    await grant(w.b, w.other).expect(201);
  });

  it('a Bearer caller with a password-only re-auth is refused', async () => {
    const w = await asAdmin();
    await prisma.$executeRaw`
      INSERT INTO public.session_reauth_proofs
        (tenant_id, user_id, session_id, authenticated_at, method)
      VALUES (${w.tenantId}::uuid, ${w.admin}::uuid, ${acting.sessionId},
        now(), 'password')`;
    acting.browser = false;
    const response = await grant(w.a, w.staff);
    expect([response.status, response.body.code]).toEqual([
      403,
      'CAPABILITY_GRANT_SECOND_FACTOR_REQUIRED',
    ]);
    await expect(namedGrants(w, w.staff)).resolves.toBe(0);
  });
});

describe('FR-082 the issuer and the self rule, each on its own', () => {
  it('an administrator of B who is staff at A grants nothing at A', async () => {
    const w = await world();
    const elsewhere = await person(w.tenantId, [w.a]);
    await roleGrant(w.tenantId, w.b, elsewhere, 'school_administrator');
    await signIn(w.tenantId, elsewhere);
    const response = await grant(w.a, w.staff);
    expect([response.status, response.body.code]).toEqual([
      403,
      'CAPABILITY_GRANT_ISSUER_REQUIRED',
    ]);
    await expect(namedGrants(w, w.staff)).resolves.toBe(0);
  });

  it('the route itself names the self refusal', async () => {
    const w = await asAdmin();
    const response = await grant(w.a, w.admin);
    expect([response.status, response.body.code]).toEqual([
      403,
      'CAPABILITY_GRANT_SELF',
    ]);
  });
});

/** A role-less row written as a fixture: what the route would have stored. */
async function namedRow(
  w: World,
  principalId: string,
  operation: string,
): Promise<void> {
  const key = sha(`${principalId}:${operation}`);
  await prisma.access_grants.create({
    data: {
      tenant_id: w.tenantId,
      scope_kind: 'SCHOOL',
      organization_id: w.a,
      principal_id: principalId,
      operations: [operation],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      effective_from: new Date(Date.now() - DAY),
      status: 'ACTIVE',
      version: 1,
      granted_by: w.admin,
      intent_id: randomUUID(),
      request_digest: key,
      grant_key: key,
    },
  });
}

describe('FR-072 a named grant alone is not tenant membership', () => {
  it('answers no for a named row and yes for a role row', async () => {
    const w = await world();
    const named = await person(w.tenantId, []);
    await namedRow(w, named, READ);
    await expect(
      holdsTenantMembership(prisma, w.tenantId, named),
    ).resolves.toBe(false);
    await expect(
      holdsTenantMembership(prisma, w.tenantId, w.staff),
    ).resolves.toBe(true);
  });
});

describe('FR-084 a person at the 200-row cap is refused, and told why', () => {
  it('refuses the next grant and names the cap', async () => {
    const w = await asAdmin();
    await prisma.access_grants.createMany({
      data: Array.from({ length: 200 }, (_, index) => ({
        tenant_id: w.tenantId,
        scope_kind: 'SCHOOL',
        organization_id: w.a,
        principal_id: w.staff,
        operations: [`fixture.operation.n${index}`],
        purposes: [],
        forbidden_purposes: [],
        delegable: false,
        mfa_condition: 'NONE',
        effective_from: new Date(Date.now() - DAY),
        status: 'ACTIVE',
        version: 1,
        granted_by: w.admin,
        intent_id: randomUUID(),
        request_digest: sha(`${w.staff}:${index}`),
        grant_key: sha(`${w.staff}:${index}`),
      })),
    });
    const response = await grant(w.a, w.staff);
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(response.body)).toContain('Too many live grants');
  });
});

describe('FR-084 drafting and approving one record are two people', () => {
  const PAIRED = [['lms.quiz.accommodation.record', 'quiz.accommodation']];

  it.each(PAIRED)(
    'a holder of %s cannot be named approver of %s',
    async (capability, family) => {
      const w = await asAdmin();
      await grant(w.a, w.staff, { capability }).expect(201);
      await expect(
        holdsForbiddenDuty(prisma, {
          tenantId: w.tenantId,
          organizationId: w.a,
          personId: w.staff,
          family,
          at: new Date(Date.now() + 1000),
        }),
      ).resolves.toBe(true);
    },
  );

  it.each(PAIRED)(
    'a named approver is refused %s (family %s)',
    async (capability, family) => {
      const w = await asAdmin();
      // Naming asks for a role row at the school.
      await prisma.user_roles.create({
        data: {
          tenant_id: w.tenantId,
          organization_id: w.a,
          user_id: w.staff,
          role: 'teacher',
        },
      });
      // Named through the naming service itself, as an administrator does.
      await new ApproverGrantsLifecycle(prisma).issue(
        {
          tenantId: w.tenantId,
          principalId: w.admin,
          impersonated: false,
          mfaVerified: true,
        },
        {
          organizationId: w.a,
          family,
          personId: w.staff,
          intentId: randomUUID(),
          effectiveTo: new Date(Date.now() + 30 * DAY),
          reason: 'names the approver of this record',
        },
      );
      const response = await grant(w.a, w.staff, { capability });
      expect(answer(response)).toEqual([409, 'ACCESS.GRANT.DUTY_CONFLICT']);
      await expect(namedGrants(w, w.staff)).resolves.toBe(1);
    },
  );
});
