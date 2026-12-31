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
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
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
import { EncryptionService } from '../common/encryption.service';
import { SchoolCapabilityGrantsModule } from '../school-capability-grants/school-capability-grants.module';
import { SupabaseService } from '../supabase/supabase.service';
import { UniversityModule } from './university.module';

jest.setTimeout(180_000);

jest.mock('../auth/bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../auth/bff-request-intake.guard'),
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

const DRAFT = 'university.course.draft';
const PUBLISH = 'university.course.publish';
const DAY = 86_400_000;
const BASE = '/university/course-catalogue';

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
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
      UniversityModule,
    ],
  })
    .useMocker((token) => {
      if (token === ConfigService) return { get: () => undefined };
      return typeof token === 'function' ? {} : undefined;
    })
    .overrideProvider(EncryptionService)
    .useValue({})
    .overrideProvider(SupabaseService)
    .useValue({})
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
            sessionId: acting.providerSessionId,
            actorSub: acting.actorSub,
          },
        });
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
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

async function departmentAt(tenantId: string, organizationId: string) {
  const faculty = await prisma.faculties.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      faculty_name: 'Faculty',
      faculty_code: randomUUID(),
    },
  });
  return prisma.academic_departments.create({
    data: {
      tenant_id: tenantId,
      faculty_id: faculty.id,
      name: 'Department',
      code: randomUUID(),
    },
  });
}

describe('FR-025 course catalogue over the product grant route', () => {
  it('grant, draft, a different person publishes, the course is listed', async () => {
    const w = await world();
    const drafter = await person(w.tenantId, [w.a]);
    const publisher = await person(w.tenantId, [w.a]);
    const department = await departmentAt(w.tenantId, w.a);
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
    await proveSecondFactor();
    const picked = await as().get('/departments').expect(200);
    expect(picked.body.items.map((d: { id: string }) => d.id)).toEqual([
      department.id,
    ]);
    const draft = await as().post('/drafts', sent).expect(201);
    const publish = `/drafts/${draft.body.id}/publish`;
    await as().post(publish, { expected_revision: 1 }).expect(403);

    // A support session of the publisher is refused.
    await signIn(w.tenantId, publisher);
    await proveSecondFactor();
    acting.actorSub = randomUUID();
    await as().post(publish, { expected_revision: 1 }).expect(403);
    await as().get('/courses').expect(403);

    await signIn(w.tenantId, publisher);
    await proveSecondFactor();
    await as().post(publish, { expected_revision: 1 }).expect(200);
    const listed = await as().get('/courses').expect(200);
    expect(listed.body.items).toMatchObject([
      { id: draft.body.course_id, code: 'CSC101', version: 1 },
    ]);
    expect(listed.body.counts).toEqual({
      published: 1,
      drafts: 0,
      retired: 0,
    });

    // The other school's administrator grants there; that holder sees nothing
    // of this school and cannot write into it.
    const otherAdmin = await administratorOf(w.tenantId, w.b);
    await signIn(w.tenantId, otherAdmin);
    await grant(w.b, w.other, { capability: DRAFT }).expect(201);
    await signIn(w.tenantId, w.other);
    await proveSecondFactor();
    const elsewhere = await as().get('/courses').expect(200);
    expect(elsewhere.body.items).toEqual([]);
    await as()
      .post('/drafts', { ...sent, intent_id: randomUUID() })
      .expect(404);
  });
});
