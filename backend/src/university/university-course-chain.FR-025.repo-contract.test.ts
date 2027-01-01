/**
 * Feature 88 FR-025, the whole chain: a school administrator grants the two
 * course duties through the product grant route (feature 30 FR-086), one
 * person drafts, a different person publishes, and the course is listed.
 * Real controllers, RecentReauthGuard, path-school guard, course guard, grant
 * store and migrations. Stand-ins: SupabaseGuard (who is signed in), the BFF
 * session lookup, and the step-up and elevation rows the identity provider
 * would cause. The administrator's and each person's school membership rows
 * are seeded; the course grants are not.
 */
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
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
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { SearchService } from '../search/search.service';
import { StoredInstitutionRulesGrants } from '../institution-rules/institution-rules-stored-grants';

jest.setTimeout(180_000);

jest.mock('../auth/bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../auth/bff-request-intake.guard'),
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

const mockWaiting: { change?: () => Promise<unknown> } = {};
jest.mock('./university-structure-write.helper', () => {
  const real = jest.requireActual<
    typeof import('./university-structure-write.helper')
  >('./university-structure-write.helper');
  const waiting =
    <A extends unknown[], R>(write: (...args: A) => Promise<R>) =>
    async (...args: A): Promise<R> => {
      const { change } = mockWaiting;
      mockWaiting.change = undefined;
      await change?.();
      return write(...args);
    };
  return {
    ...real,
    structureWrite: waiting(real.structureWrite),
    managedStructureWrite: waiting(real.managedStructureWrite),
  };
});

const DRAFT = 'university.course.draft';
const PUBLISH = 'university.course.publish';
const DAY = 86_400_000;
const BASE = '/university/course-catalogue';

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
const savedEnv = { ...process.env };
let factors: MfaBindingStore;
let elevations: SessionElevationStore;
/** The session the BFF would have admitted for the next request. */
let acting = {
  userId: '',
  tenantId: '',
  /** The web session: what the step-up is written and read under. */
  sessionId: '',
  /** The provider's session: the principal's own, another number. */
  providerSessionId: '',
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
  // Prisma replaces the connection on the duplicate reservation (P2002).
  // Let its replacement connect while the socket server closes the first.
  // The application pool still runs one query at a time.
  process.env.RELEASE_AUTHORITY_PGLITE_MAX_CONNECTIONS = '2';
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
  Object.assign(process.env, {
    NODE_ENV: 'test',
    FRONTEND_URL: 'https://portal.fixture.example',
    SUPABASE_URL: 'https://identity.fixture.example',
    SUPABASE_ANON_KEY: 'a'.repeat(32),
    SUPABASE_SERVICE_ROLE_KEY: 'test-1',
    SUPABASE_JWT_SECRET: 'b'.repeat(40),
    EVENT_FEED_CURSOR_SECRET: 'c'.repeat(40),
    ENCRYPTION_KEY: 'x'.repeat(40),
  });
  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(WEB_CEREMONIES_RUNTIME)
    .useValue(runtime)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      async canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest<RoleScopedRequest>();
        Object.assign(req, {
          __bff: acting.browser,
          user: {
            sub: acting.userId,
            userId: acting.userId,
            tenant_id: acting.tenantId,
            sessionId: acting.providerSessionId,
            actorSub: acting.actorSub,
          },
        });
        // As the strategy does: name the principal, then take the snapshot.
        await requestAuthorizationSnapshot(prisma, req);
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await db?.stop();
  process.env = savedEnv;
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

/** Seed staff membership or a named duty for the withdrawal matrix. The
 * grant route itself is exercised separately, within its 20/minute budget. */
async function roleGrant(
  tenantId: string,
  organizationId: string,
  principalId: string,
  duty: 'school_administrator' | 'teacher' | { capability: string },
  until: Date | null = null,
  salt = '',
): Promise<void> {
  const role = typeof duty === 'string' ? duty : null;
  const operations =
    typeof duty === 'string' ? [...ROLE_CAPABILITIES[duty]] : [duty.capability];
  const key = sha(
    `${principalId}:${organizationId}:${role ?? operations[0]}${salt}`,
  );
  await prisma.access_grants.create({
    data: {
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      organization_id: organizationId,
      principal_id: principalId,
      role,
      operations,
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
    providerSessionId: randomUUID(),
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

const post = (path: string, body: object) =>
  request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', randomUUID())
    .send(body);

const body = (personId: string, over: Record<string, unknown> = {}) => ({
  intent_id: randomUUID(),
  capability: DRAFT,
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

/** The provider-owned elevation of the session now signed in (aal2). */
async function proveSecondFactor(): Promise<void> {
  await prisma.$executeRaw`
    INSERT INTO public.bff_session_principals (user_id)
    VALUES (${acting.userId}::uuid) ON CONFLICT DO NOTHING`;
  await prisma.$executeRaw`
    INSERT INTO public.auth_mfa_elevations
      (subject_user_id, provider_session_id, factor_id, principal_epoch)
    VALUES (${acting.userId}::uuid, ${acting.providerSessionId}, 'f', 0)`;
}

const as = () => {
  const server = () => request(app.getHttpServer());
  return {
    get: (path: string) => server().get(`${BASE}${path}`),
    post: (path: string, payload: object = {}) =>
      server().post(`${BASE}${path}`).send(payload),
  };
};

const manage = 'academic.structure.manage';
const faculties = '/university/faculties';
const departments = '/university/departments';
const options = (kind: string) =>
  request(app.getHttpServer()).get(
    `/university/structure/${kind === 'schools' ? 'faculties?kind=schools' : kind}`,
  );
const rename = (path: string, data: object) =>
  request(app.getHttpServer()).patch(path).send(data);
const end = (id: string) =>
  request(app.getHttpServer()).delete(`${departments}/${id}`);

async function departmentAt(w: Awaited<ReturnType<typeof world>>) {
  const faculty = {
    organization_id: w.a,
    faculty_name: 'Science',
    faculty_code: 'SCI',
  };
  await signIn(w.tenantId, w.staff);
  await proveSecondFactor();
  await post(faculties, faculty).expect(403);
  await signIn(w.tenantId, w.admin);
  await grant(w.a, w.staff, { capability: manage }).expect(201);
  await signIn(w.tenantId, w.staff);
  const intent = randomUUID();
  const create = () =>
    request(app.getHttpServer())
      .post(faculties)
      .set('Idempotency-Key', intent)
      .send(faculty);
  await create().expect(403);
  await proveSecondFactor();
  acting.actorSub = randomUUID();
  await create().expect(403);
  acting.actorSub = undefined;
  await post(faculties, { ...faculty, organization_id: w.b }).expect(404);
  await post(faculties, {
    ...faculty,
    organization_id: (await world()).a,
  }).expect(404);
  const schools = await options('schools').expect(200);
  expect(schools.body.data.items).toEqual([
    expect.objectContaining({ id: w.a }),
  ]);
  // Keep the two legitimate submissions outside the refusal burst. The real
  // short throttle tier meters this route over a one-second window.
  await pause(1100);
  const created = await create().expect(201);
  const facultyId = created.body.data.id;
  for (let attempt = 0; attempt < 3; attempt++) {
    await pause(1100);
    const replay = await create().expect(201);
    expect(replay.body.data.id).toBe(facultyId);
  }
  await rename(`${faculties}/${facultyId}`, {
    faculty_name: 'Sciences',
  }).expect(200);
  const list = await options('faculties').expect(200);
  expect(list.body.data.items).toMatchObject([
    { id: facultyId, name: 'Sciences' },
  ]);
  const payload = { faculty_id: facultyId, name: 'Computing', code: 'CS' };
  const department = await post(departments, payload).expect(201);
  await rename(`${departments}/${department.body.data.id}`, {
    name: 'Computer Science',
  }).expect(200);
  const rows = await options('departments').expect(200);
  expect(rows.body.data.items).toMatchObject([
    { id: department.body.data.id, name: 'Computer Science' },
  ]);
  const empty = await post(departments, { ...payload, code: 'TEMP' }).expect(
    201,
  );
  const where = { tenant_id: w.tenantId, id: empty.body.data.id };
  await prisma.academic_departments.update({
    where,
    data: { chair_id: w.staff },
  });
  await end(where.id).expect(409);
  await prisma.academic_departments.update({ where, data: { chair_id: null } });
  await end(where.id).expect(200);
  return department.body.data;
}

describe('FR-025 course catalogue over the product grant route', () => {
  it('FR-025-AC13 empty school, grant, draft, a different person publishes, the course is listed', async () => {
    const w = await world();
    const drafter = await person(w.tenantId, [w.a]);
    const publisher = await person(w.tenantId, [w.a]);
    const department = await departmentAt(w);
    const sent = {
      intent_id: randomUUID(),
      department_id: department.id,
      code: 'CSC101',
      name: 'Programming',
      credits: 3,
    };

    // Before any grant both are refused.
    await signIn(w.tenantId, drafter);
    await proveSecondFactor();
    await as().post('/drafts', sent).expect(403);
    await as().get('/courses').expect(403);

    await signIn(w.tenantId, w.admin);
    await grant(w.a, drafter, { capability: DRAFT }).expect(201);
    await grant(w.a, publisher, { capability: PUBLISH }).expect(201);
    // The route never gives one person both duties.
    const both = await grant(w.a, drafter, { capability: PUBLISH });
    expect(both.status).toBeGreaterThanOrEqual(400);
    await expect(
      prisma.user_roles.count({ where: { tenant_id: w.tenantId } }),
    ).resolves.toBe(0);

    await signIn(w.tenantId, drafter);
    await as().post('/drafts', sent).expect(403);
    await proveSecondFactor();
    const picked = await as().get('/departments').expect(200);
    expect(picked.body.data.items.map((d: { id: string }) => d.id)).toEqual([
      department.id,
    ]);
    await pause(1100);
    const draft = await as().post('/drafts', sent).expect(201);
    const repeated = await as().post('/drafts', sent).expect(201);
    expect(repeated.body.data.id).toBe(draft.body.data.id);
    const discarded = { ...sent, code: 'TEMP', intent_id: randomUUID() };
    const retry = () =>
      as()
        .post('/drafts', discarded)
        .set('Idempotency-Key', discarded.intent_id);
    const temporary = await retry().expect(201);
    expect(temporary.body.data.can_discard).toBe(true);
    await as().post(`/drafts/${temporary.body.data.id}/discard`).expect(200);
    const terminal = await retry().expect(409);
    expect(JSON.stringify(terminal.body)).toContain('draft was discarded');
    const publish = `/drafts/${draft.body.data.id}/publish`;
    await as().post(publish, { expected_revision: 1 }).expect(403);

    // A support session of the publisher is refused.
    await signIn(w.tenantId, publisher);
    await proveSecondFactor();
    acting.actorSub = randomUUID();
    await as().post(publish, { expected_revision: 1 }).expect(403);
    await as().get('/courses').expect(403);

    await signIn(w.tenantId, publisher);
    await as().post(publish, { expected_revision: 1 }).expect(403);
    await proveSecondFactor();
    await as().post(publish, { expected_revision: 1 }).expect(200);
    const listed = await as().get('/courses').expect(200);
    expect(listed.body.data.items).toMatchObject([
      { id: draft.body.data.course_id, code: 'CSC101', version: 1 },
    ]);
    expect(listed.body.data.counts).toEqual({
      published: 1,
      drafts: 0,
      retired: 0,
    });

    // The other school's administrator grants there; that holder sees nothing
    // of this school and cannot write into it.
    await signIn(w.tenantId, w.staff);
    await proveSecondFactor();
    await end(department.id).expect(409);
    const otherAdmin = await administratorOf(w.tenantId, w.b);
    const otherPublisher = await person(w.tenantId, [w.b]);
    await signIn(w.tenantId, otherAdmin);
    await grant(w.b, w.other, { capability: DRAFT }).expect(201);
    await grant(w.b, otherPublisher, { capability: PUBLISH }).expect(201);
    await signIn(w.tenantId, w.other);
    await proveSecondFactor();
    const elsewhere = await as().get('/courses').expect(200);
    expect(elsewhere.body.data.items).toEqual([]);
    await as()
      .post('/drafts', { ...sent, intent_id: randomUUID() })
      .expect(404);

    // AC12: a move is a fixture event, not an action available to the manager.
    await pause(1100);
    await signIn(w.tenantId, drafter);
    await proveSecondFactor();
    const courseId = draft.body.data.course_id;
    const next = await as()
      .post('/drafts', {
        course_id: courseId,
        intent_id: randomUUID(),
        name: 'Private proposed revision',
        code: sent.code,
        credits: 4,
      })
      .expect(201);
    const tenant_id = w.tenantId;
    const destination = await prisma.faculties.create({
      data: {
        tenant_id,
        organization_id: w.b,
        faculty_name: 'Destination',
        faculty_code: 'DEST',
      },
    });
    await prisma.academic_departments.update({
      where: { tenant_id, id: department.id },
      data: { faculty_id: destination.id },
    });
    await signIn(tenant_id, otherPublisher);
    await proveSecondFactor();
    const refusal = await as().post(`/courses/${courseId}/retire`).expect(409);
    const text = JSON.stringify(refusal.body);
    expect(text).toContain('open draft from another school');
    expect(text).not.toContain('Private proposed revision');
    expect(text).not.toContain(w.a);
    await expect(
      prisma.university_course_versions.count({
        where: {
          tenant_id,
          organization_id: w.a,
          id: next.body.data.id,
          state: 'draft',
        },
      }),
    ).resolves.toBe(1);
  });

  it('FR-025-AC13 an administrator label alone grants no structure duty', async () => {
    const w = await world();
    await prisma.user_roles.create({
      data: {
        tenant_id: w.tenantId,
        organization_id: w.a,
        user_id: w.staff,
        role: 'school_admin',
      },
    });
    await signIn(w.tenantId, w.staff);
    await proveSecondFactor();
    await post(faculties, {
      organization_id: w.a,
      faculty_name: 'Science',
      faculty_code: 'SCI',
    }).expect(403);
    await options('schools').expect(403);
    await as().get('/courses').expect(403);
    await as().get('/drafts').expect(403);
  });
});

/**
 * What another person commits after the guards admitted this request and before
 * its transaction gets the lock. (PGlite has one connection: a real second
 * session is not proven here.)
 */
function whileItWaits(change: () => Promise<unknown>): void {
  mockWaiting.change = change;
}

const keyed = (
  method: 'post' | 'patch' | 'delete',
  path: string,
  key: string,
  data: object = {},
) =>
  request(app.getHttpServer())
    [method](path)
    .set('Idempotency-Key', key)
    .send(data);

describe('FR-025 round 3: the live duty decides inside the write', () => {
  /** School A with its faculty, and a manager of A who proved both factors. */
  async function managed(seedDuty = false) {
    const w = await world();
    if (seedDuty) {
      await roleGrant(w.tenantId, w.a, w.staff, { capability: manage });
    } else {
      await signIn(w.tenantId, w.admin);
      await grant(w.a, w.staff, { capability: manage }).expect(201);
    }
    const back = async () => {
      await signIn(w.tenantId, w.staff);
      await proveSecondFactor();
    };
    await back();
    const made = await post(faculties, {
      organization_id: w.a,
      faculty_name: 'Science',
      faculty_code: 'SCI',
    }).expect(201);
    const facultyId = made.body.data.id as string;
    const inTenant = { tenant_id: w.tenantId, id: facultyId };
    const moveTo = (organization_id: string) =>
      prisma.faculties.update({ where: inTenant, data: { organization_id } });
    const duty = {
      tenant_id: w.tenantId,
      principal_id: w.staff,
      operations: { has: manage },
    };
    const endDuty = () =>
      prisma.access_grants.updateMany({
        where: duty,
        data: { status: 'REVOKED' },
      });
    const restoreDuty = () =>
      prisma.access_grants.updateMany({
        where: duty,
        data: { status: 'ACTIVE' },
      });
    return { ...w, back, facultyId, moveTo, endDuty, restoreDuty };
  }
  const departmentsOf = (tenant_id: string) =>
    prisma.academic_departments.count({ where: { tenant_id } });

  it('FR-025-AC14 a faculty that moved to B while the request waited takes no department and no name from a manager of A', async () => {
    const m = await managed();
    whileItWaits(() => m.moveTo(m.b));
    await post(departments, {
      faculty_id: m.facultyId,
      name: 'Computing',
      code: 'CS',
    }).expect(404);
    await expect(departmentsOf(m.tenantId)).resolves.toBe(0);
    await m.moveTo(m.a);
    whileItWaits(() => m.moveTo(m.b));
    await rename(`${faculties}/${m.facultyId}`, {
      faculty_name: 'Taken',
    }).expect(404);
    await expect(
      prisma.faculties.count({
        where: { tenant_id: m.tenantId, faculty_name: 'Taken' },
      }),
    ).resolves.toBe(0);
  });

  it('FR-025-AC14 a structure duty that ended while the request waited writes nothing, and the same key works once it is back', async () => {
    const m = await managed();
    const key = randomUUID();
    const make = () =>
      keyed('post', departments, key, {
        faculty_id: m.facultyId,
        name: 'Computing',
        code: 'CS',
      });
    whileItWaits(m.endDuty);
    await make().expect(403);
    await expect(departmentsOf(m.tenantId)).resolves.toBe(0);
    await m.restoreDuty();
    await pause(1100);
    await make().expect(201);
    await expect(departmentsOf(m.tenantId)).resolves.toBe(1);
  });

  it('FR-025-AC15 a rename names no dean or chair, and its stored answer needs the unit in a school still managed', async () => {
    const m = await managed();
    const made = await post(departments, {
      faculty_id: m.facultyId,
      name: 'Computing',
      code: 'CS',
    }).expect(201);
    const id = made.body.data.id as string;
    await prisma.academic_departments.update({
      where: { tenant_id: m.tenantId, id },
      data: { chair_id: m.staff },
    });
    const key = randomUUID();
    const again = () =>
      keyed('patch', `${departments}/${id}`, key, { name: 'Informatics' });
    const first = await again().expect(200);
    expect(JSON.stringify(first.body)).not.toContain(m.staff);
    expect(first.body.data).not.toHaveProperty('chair');
    await pause(1100);
    await again().expect(200);
    const facultyRename = await rename(`${faculties}/${m.facultyId}`, {
      faculty_name: 'Sciences',
    }).expect(200);
    expect(facultyRename.body.data).not.toHaveProperty('dean');
    await m.moveTo(m.b);
    const refused = await again().expect(404);
    expect(JSON.stringify(refused.body)).not.toContain('Informatics');
    await m.moveTo(m.a);
    await m.endDuty();
    await pause(1100);
    await again().expect(403);
  });

  it('FR-025-AC14 a deletion refused for a chair frees its request; the same key deletes once the chair is gone', async () => {
    const m = await managed();
    const made = await post(departments, {
      faculty_id: m.facultyId,
      name: 'Computing',
      code: 'CS',
    }).expect(201);
    const where = { tenant_id: m.tenantId, id: made.body.data.id as string };
    const chair = (chair_id: string | null) =>
      prisma.academic_departments.update({ where, data: { chair_id } });
    const key = randomUUID();
    const remove = () => keyed('delete', `${departments}/${where.id}`, key);
    await chair(m.staff);
    await remove().expect(409);
    await chair(null);
    await pause(1100);
    await remove().expect(200);
    await expect(departmentsOf(m.tenantId)).resolves.toBe(0);
  });

  it('FR-025-AC14 a course request stands for its content, and publication reads the live grant', async () => {
    const m = await managed();
    const made = await post(departments, {
      faculty_id: m.facultyId,
      name: 'Computing',
      code: 'CS',
    }).expect(201);
    const drafter = await person(m.tenantId, [m.a]);
    const publisher = await person(m.tenantId, [m.a]);
    await signIn(m.tenantId, m.admin);
    await grant(m.a, drafter, { capability: DRAFT }).expect(201);
    await grant(m.a, publisher, { capability: PUBLISH }).expect(201);
    await signIn(m.tenantId, drafter);
    await proveSecondFactor();
    const sent = {
      intent_id: randomUUID(),
      department_id: made.body.data.id as string,
      code: 'CSC101',
      name: 'Programming',
      credits: 3,
    };
    const drafts = `${BASE}/drafts`;
    const versions = () =>
      prisma.university_course_versions.count({
        where: { tenant_id: m.tenantId },
      });
    const key = randomUUID();
    const draft = await keyed('post', drafts, key, sent).expect(201);
    // The same intent with another name, under a new key.
    await post(drafts, { ...sent, name: 'Another course' }).expect(409);
    await pause(1100);
    // A second intent under the first key.
    const second = await keyed('post', drafts, key, {
      ...sent,
      intent_id: randomUUID(),
      code: 'CSC102',
    });
    expect(second.status).toBeGreaterThanOrEqual(400);
    await expect(versions()).resolves.toBe(1);
    await keyed('post', drafts, key, sent).expect(201);
    // An edit does not change what the first request stood for.
    await request(app.getHttpServer())
      .put(`${drafts}/${draft.body.data.id}`)
      .set('Idempotency-Key', randomUUID())
      .send({
        code: 'CSC101',
        name: 'Programming I',
        credits: 3,
        expected_revision: 1,
      })
      .expect(200);
    await pause(1100);
    await post(drafts, sent).expect(201);

    await signIn(m.tenantId, publisher);
    await proveSecondFactor();
    const publish = () =>
      as().post(`/drafts/${draft.body.data.id}/publish`, {
        expected_revision: 2,
      });
    whileItWaits(() =>
      prisma.access_grants.updateMany({
        where: {
          tenant_id: m.tenantId,
          principal_id: publisher,
          operations: { has: PUBLISH },
        },
        data: { status: 'REVOKED' },
      }),
    );
    await publish().expect(403);
    await expect(
      prisma.university_courses.count({ where: { tenant_id: m.tenantId } }),
    ).resolves.toBe(0);
  });

  const curriculum = 'university.curriculum_rule.version';
  const certification = 'tvet.certification_rule.version';
  const decision = 'tvet.certification_decision.record';

  async function ruleSchool() {
    const m = await managed(true);
    const made = await post(departments, {
      faculty_id: m.facultyId,
      name: 'Computing',
      code: 'CS',
    }).expect(201);
    const programme = {
      organization_id: m.a,
      department_id: made.body.data.id as string,
      code: 'BSC-CS',
      name: 'Computer Science',
      program_type: 'bachelor',
      duration_years: '4.0',
      total_credits: 120,
      is_offered: true,
      effective_from: '2027-01-01T00:00:00.000Z',
      base_version: 0,
      reason: 'New programme of the department',
    };
    const path = '/university/programmes/drafts';
    const holder = await person(m.tenantId, [m.a, m.b]);
    const login = async () => {
      await signIn(m.tenantId, holder);
      await proveSecondFactor();
    };
    const appoint = async (capability: string) => {
      await roleGrant(m.tenantId, m.a, holder, { capability });
      await roleGrant(m.tenantId, m.b, holder, { capability });
      await login();
    };
    return { ...m, programme, path, holder, appoint, login };
  }

  // Interleave immediately after the real reader answers, without replacing
  // its result or any guard. A single PGlite connection cannot race two txs.
  function afterAdmission(change: () => Promise<unknown>) {
    const reader = StoredInstitutionRulesGrants.prototype;
    const read = reader.grantsFor;
    const spy = jest.spyOn(reader, 'grantsFor');
    spy.mockImplementationOnce(async function (
      this: StoredInstitutionRulesGrants,
      ...args
    ) {
      spy.mockRestore();
      const held = await read.call(this, ...args);
      await change();
      return held;
    });
  }

  async function ruleWrite(kind: string) {
    const m = await ruleSchool();
    const tenant_id = m.tenantId;
    const scope = { tenant_id, organization_id: m.a };
    const common = {
      organization_id: m.a,
      intent_id: randomUUID(),
      base_version_no: 0,
      source_document_ref: 'reviewed-source/rule/row',
    };
    if (kind === 'programme')
      return {
        m,
        capability: curriculum,
        path: m.path,
        payload: m.programme,
        count: () => prisma.academic_programme_drafts.count({ where: scope }),
      };
    if (kind === 'curriculum') {
      const {
        department_id,
        code,
        name,
        program_type,
        duration_years,
        total_credits,
      } = m.programme;
      const program = await prisma.academic_programs.create({
        data: {
          tenant_id,
          department_id,
          code,
          name,
          program_type,
          duration_years,
          total_credits,
        },
      });
      return {
        m,
        capability: curriculum,
        path: `/university/programmes/${program.id}/curriculum-rule-versions`,
        count: () => prisma.curriculum_rule_versions.count({ where: scope }),
        payload: {
          ...common,
          duration: { value: '7', unit: 'weeks' },
          credit: {
            system: 'Row credits',
            total_required: '13',
            unit_label: 'units',
          },
          grading: {
            scale_name: 'Row scale',
            bands: [
              { label: 'F', minimum: '0', maximum: '39', passing: false },
              { label: 'P', minimum: '40', maximum: '100', passing: true },
            ],
          },
          practical: { required: false },
          attachment: { required: false },
        },
      };
    }
    const program = await prisma.programs.create({
      data: {
        ...scope,
        program_code: 'TV',
        program_name: 'Training',
        program_type: 'certificate',
        duration_years: 1,
      },
    });
    const version = {
      ...scope,
      version_no: 1,
      source_document_ref: common.source_document_ref,
      created_by: m.staff,
      intent_digest: sha(randomUUID()),
      intent_id: randomUUID(),
    };
    const regulator = await prisma.regulator_authority_versions.create({
      data: {
        ...version,
        regulator_id: randomUUID(),
        regulator_name: 'Training board',
        jurisdiction_country: 'KE',
        effective_from: new Date(),
      },
    });
    const vocabulary = await prisma.accreditor_vocabulary_versions.create({
      data: {
        ...version,
        accreditor_id: randomUUID(),
        accreditor_name: 'Training authority',
        competencies: [{ code: 'U', title: 'Unit', status: 'active' }],
        result_terms: ['met', 'unmet', 'cert', 'notcert'].map((term) => ({
          term,
          label: term,
        })),
      },
    });
    const rule = {
      regulator_authority_version_id: regulator.id,
      accreditor_vocabulary_version_id: vocabulary.id,
      composition_rule: {
        operator: 'all_of',
        components: ['theory', 'practical'].map((evidence) => ({
          evidence,
          satisfying_terms: ['met'],
        })),
        award_term: 'cert',
        not_awarded_term: 'notcert',
      },
    };
    if (kind === 'certification')
      return {
        m,
        capability: certification,
        // One person drafts; the version itself needs a second person.
        path: `/tvet/programmes/${program.id}/certification-rule-drafts`,
        payload: { ...common, ...rule, source_document_date: '2025-11-30' },
        count: () => prisma.tvet_rule_drafts.count({ where: scope }),
      };
    const selected = await prisma.certification_rule_versions.create({
      data: { ...version, ...rule, programme_id: program.id },
    });
    const student = await prisma.students.create({
      data: {
        ...scope,
        admission_number: 'ST1',
        first_name: 'Test',
        last_name: 'Student',
      },
    });
    const staff = await prisma.staff.create({
      data: {
        ...scope,
        user_id: m.staff,
        staff_number: 'T1',
        employee_type: 'teacher',
        designation: 'Teacher',
        gender: 'male',
        phone: '0700000000',
      },
    });
    const unit = await prisma.competency_units.create({
      data: {
        tenant_id,
        program_id: program.id,
        unit_code: 'U',
        unit_title: 'Unit',
        total_hours: 3,
        level: 1,
      },
    });
    const enrollment = await prisma.student_program_enrollments.create({
      data: {
        tenant_id,
        student_id: student.id,
        program_id: program.id,
        admission_year: 2026,
        expected_completion_year: 2027,
        registration_number: 'R1',
      },
    });
    const assessment = await prisma.competency_assessments.create({
      data: {
        tenant_id,
        student_id: student.id,
        unit_id: unit.id,
        enrollment_id: enrollment.id,
        assessor_id: staff.id,
      },
    });
    return {
      m,
      capability: decision,
      path: `/tvet/competency-assessments/${assessment.id}/certification-decision`,
      payload: {
        organization_id: m.a,
        intent_id: randomUUID(),
        certification_rule_version_id: selected.id,
      },
      count: () =>
        prisma.competency_assessments.count({
          where: {
            tenant_id,
            id: assessment.id,
            certification_rule_version_id: selected.id,
          },
        }),
    };
  }

  it.each(['programme', 'curriculum', 'certification', 'decision'])(
    'J103 AC1 %s withdrawal frees the key and a sibling grant cannot replay',
    async (kind) => {
      const { m, capability, path, payload, count } = await ruleWrite(kind);
      await m.appoint(capability);
      const change = (status: string) =>
        prisma.access_grants.updateMany({
          where: {
            tenant_id: m.tenantId,
            organization_id: m.a,
            principal_id: m.holder,
            operations: { has: capability },
          },
          data: { status },
        });
      const key = randomUUID();
      const send = () => keyed('post', path, key, payload);
      const keys = () =>
        prisma.idempotency_keys.count({ where: { tenant_id: m.tenantId } });
      const before = await keys();
      afterAdmission(() => change('REVOKED'));
      const refused = {
        status: (await send()).status,
        rows: await count(),
        keys: await keys(),
      };
      await change('ACTIVE');
      await send().expect(201);
      await send().expect(201);
      afterAdmission(() => change('REVOKED'));
      const waitingReplay = (await send()).status;
      await pause(1100);
      await post(path, payload).expect(404);
      const replay = (await send()).status;
      expect({ refused, waitingReplay, replay }).toEqual({
        refused: { status: 403, rows: 0, keys: before },
        waitingReplay: 403,
        replay: 404,
      });
      expect(await count()).toBe(1);
    },
  );

  it('J103 AC2 unpublished programme blocks department deletion', async () => {
    const m = await ruleSchool();
    await m.appoint(curriculum);
    await post(m.path, m.programme).expect(201);
    await m.back();
    await end(m.programme.department_id).expect(409);
    expect(await departmentsOf(m.tenantId)).toBe(1);
  });

  it('J103 AC2 draft first prevents deletion; moved department refusal frees the key', async () => {
    const m = await ruleSchool();
    await m.appoint(curriculum);
    const key = randomUUID();
    const send = () => keyed('post', m.path, key, m.programme);
    await m.moveTo(m.b);
    await send().expect(404);
    await m.moveTo(m.a);
    await send().expect(201);
    await m.back();
    await end(m.programme.department_id).expect(409);
    expect(await departmentsOf(m.tenantId)).toBe(1);
  });

  it('J103 AC2 deletion first leaves no programme draft', async () => {
    const m = await ruleSchool();
    await end(m.programme.department_id).expect(200);
    await m.appoint(curriculum);
    await post(m.path, m.programme).expect(404);
    expect(
      await prisma.academic_programme_drafts.count({
        where: { tenant_id: m.tenantId },
      }),
    ).toBe(0);
  });

  it('J103 AC2 moved courses disappear from both replay paths', async () => {
    const m = await managed(true);
    const made = await post(departments, {
      faculty_id: m.facultyId,
      name: 'Computing',
      code: 'CS',
    }).expect(201);
    const drafter = await person(m.tenantId, [m.a]);
    const publisher = await person(m.tenantId, [m.a]);
    await roleGrant(m.tenantId, m.a, drafter, { capability: DRAFT });
    await roleGrant(m.tenantId, m.a, publisher, { capability: PUBLISH });
    await signIn(m.tenantId, drafter);
    await proveSecondFactor();
    const sent = {
      intent_id: randomUUID(),
      department_id: made.body.data.id as string,
      code: 'CSC101',
      name: 'Programming',
      credits: 3,
    };
    const drafts = `${BASE}/drafts`;
    const key = randomUUID();
    const create = () => keyed('post', drafts, key, sent);
    const id = (await create().expect(201)).body.data.id;
    const editId = randomUUID();
    const edit = () =>
      request(app.getHttpServer())
        .put(`${drafts}/${id}`)
        .set('Idempotency-Key', editId)
        .send({
          code: sent.code,
          name: 'Programming I',
          credits: 3,
          expected_revision: 1,
        });
    await edit().expect(200);
    await m.moveTo(m.b);
    const open = await as().get('/drafts').expect(200);
    const moved = [
      (await create()).status,
      (await post(drafts, sent)).status,
      (await edit()).status,
    ];
    await m.moveTo(m.a);
    await signIn(m.tenantId, publisher);
    await proveSecondFactor();
    const publishId = randomUUID();
    const publish = () =>
      keyed('post', `${drafts}/${id}/publish`, publishId, {
        expected_revision: 2,
      });
    await publish().expect(200);
    await m.moveTo(m.b);
    moved.push((await publish()).status);
    expect(moved).toEqual([404, 404, 404, 404]);
    expect(open.body.data.items).toEqual([]);
  });

  it('FR-025-AC16 a department-backed programme is drafted by a stored grant and published by the person the school named', async () => {
    const m = await managed();
    const made = await post(departments, {
      faculty_id: m.facultyId,
      name: 'Computing',
      code: 'CS',
    }).expect(201);
    const author = await person(m.tenantId, [m.a]);
    const approver = await person(m.tenantId, [m.a]);
    const programme = {
      organization_id: m.a,
      department_id: made.body.data.id as string,
      code: 'BSC-CS',
      name: 'Computer Science',
      program_type: 'bachelor',
      duration_years: '4.0',
      total_credits: 120,
      is_offered: true,
      effective_from: '2027-01-01T00:00:00.000Z',
      base_version: 0,
      reason: 'New programme of the department',
    };
    const path = '/university/programmes/drafts';
    await signIn(m.tenantId, author);
    await proveSecondFactor();
    await post(path, programme).expect(403);
    await signIn(m.tenantId, m.admin);
    await grant(m.a, author, {
      capability: 'university.curriculum_rule.version',
    }).expect(201);
    await post(`/access/schools/${m.a}/approvers`, {
      intent_id: randomUUID(),
      family: 'institution.programme',
      person_id: approver,
      effective_to: new Date(Date.now() + 30 * DAY).toISOString(),
      reason: 'Named by the head of school',
    }).expect(201);
    await signIn(m.tenantId, author);
    await post(path, programme).expect(403);
    await proveSecondFactor();
    const elsewhere = await post(path, { ...programme, organization_id: m.b });
    expect([403, 404]).toContain(elsewhere.status);
    acting.actorSub = randomUUID();
    await post(path, programme).expect(403);
    acting.actorSub = undefined;
    await pause(1100);
    const draft = await post(path, programme).expect(201);
    const publish = `${path}/${draft.body.data.id}/publish`;
    const refused = await post(publish, { organization_id: m.a });
    expect(refused.status).toBeGreaterThanOrEqual(400);
    await signIn(m.tenantId, approver);
    await proveSecondFactor();
    const published = await post(publish, { organization_id: m.a });
    expect([200, 201]).toContain(published.status);
    await expect(
      prisma.academic_programs.count({
        where: { tenant_id: m.tenantId, code: 'BSC-CS' },
      }),
    ).resolves.toBe(1);
  });
});
