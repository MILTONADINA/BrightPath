/**
 * Feature 49 "Stored holders of the outcome operations" (PROVISIONAL, ledger
 * BM-242), from an empty school on the replayed migration chain: the school's
 * administrator issues each capability through the product route, and the
 * holder acts over HTTP through the real controllers, activation guard, stored
 * capability guard, grant store and services. Stand-ins: SupabaseGuard (it sets
 * the signed-in principal and takes the real request snapshot), the provider's
 * session assurance read, the BFF session lookup and the elevation row.
 */
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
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
import { SchoolCapabilityGrantsModule } from '../school-capability-grants/school-capability-grants.module';
import { AlumniOutcomesModule } from './alumni-outcomes.module';

jest.setTimeout(180_000);

jest.mock('../auth/bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../auth/bff-request-intake.guard'),
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

// The provider's assurance read: whether THIS session proved a second factor.
jest.mock('../auth/mfa-session-proof.helper', () => ({
  ...jest.requireActual<object>('../auth/mfa-session-proof.helper'),
  loadSessionAssurance: () =>
    Promise.resolve({
      elevation: acting.proven
        ? { factorId: 'factor', elevatedAt: new Date(), principalEpoch: 1 }
        : null,
      hasVerifiedFactor: acting.proven,
    }),
}));

const DAY = 86_400_000;

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let factors: MfaBindingStore;
let elevations: SessionElevationStore;
let acting = {
  userId: '',
  tenantId: '',
  sessionId: '',
  providerSessionId: '',
  actorSub: undefined as string | undefined,
  browser: true,
  proven: false,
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
      AlumniOutcomesModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      async canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest<object>();
        const principal = {
          subjectId: acting.userId,
          sessionId: acting.providerSessionId,
        };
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
        await requestAuthorizationSnapshot(prisma, req, principal);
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
type World = Awaited<ReturnType<typeof world>>;

/** Sign in as this person; `elevated` completes the role-grant step-up. */
async function signIn(
  tenantId: string,
  userId: string,
  elevated = true,
): Promise<void> {
  acting = {
    proven: false,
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

/** A signed-in request of a tenant member; `proven` is the second factor. */
function as(w: World, userId: string, proven = false): void {
  acting = {
    ...acting,
    userId,
    tenantId: w.tenantId,
    providerSessionId: randomUUID(),
    actorSub: undefined,
    proven,
  };
}

const post = (path: string, body: object, key: string = randomUUID()) =>
  request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', key)
    .send(body);
const get = (path: string) => request(app.getHttpServer()).get(path);

/** The school administrator names the holder, through the product route. */
async function issue(w: World, capability: string, personId: string) {
  await signIn(w.tenantId, w.admin);
  return post(`/access/schools/${w.a}/capabilities`, {
    intent_id: randomUUID(),
    capability,
    person_id: personId,
    effective_to: new Date(Date.now() + 30 * DAY).toISOString(),
    reason: 'Appointed by the head of school',
  });
}

const chapter = (organizationId: string) => ({
  organization_id: organizationId,
  intent_id: randomUUID(),
  name: 'Nairobi chapter',
  region_level: 'COUNTRY',
  region_code: 'KE',
  international: false,
  purpose_grant_ref: 'purpose-grant-1',
  cohort_grant_ref: 'cohort-grant-1',
});
const approval = (organizationId: string) => ({
  organization_id: organizationId,
  approval_ref: 'board-minute-4',
});

let w: World;
let approver: string;
let chapterId: string;

beforeAll(async () => {
  w = await world();
  approver = await person(w.tenantId, [w.a]);
});

describe('stored holders of the alumni outcome operations, from an empty school', () => {
  it('refuses the administrator, staff and a bare role label before any grant', async () => {
    as(w, w.admin, true);
    await post('/alumni/chapters', chapter(w.a)).expect(403);
    const labelled = await person(w.tenantId, [w.a]);
    await prisma.user_roles.create({
      data: {
        user_id: labelled,
        tenant_id: w.tenantId,
        organization_id: w.a,
        role: 'admin',
      },
    });
    as(w, labelled, true);
    await post('/alumni/chapters', chapter(w.a)).expect(403);
    await get(`/alumni/chapters?organization_id=${w.a}`).expect(403);
  });

  it('lets the named creator create, and only the creator act', async () => {
    expect((await issue(w, 'alumni.chapters.create', w.staff)).status).toBe(
      201,
    );
    as(w, w.staff);
    const made = await post('/alumni/chapters', chapter(w.a)).expect(201);
    chapterId = String(made.body.id);
    expect(made.body.state).toBe('PENDING_APPROVAL');
    await post(`/alumni/chapters/${chapterId}/approve`, approval(w.a)).expect(
      403,
    );
  });

  it('never gives the creator the approving capability', async () => {
    const refused = await issue(w, 'alumni.chapters.approve', w.staff);
    expect([refused.status, refused.body.code]).toEqual([
      409,
      'ACCESS.GRANT.DUTY_CONFLICT',
    ]);
    expect(await prisma.user_roles.count({ where: { user_id: w.staff } })).toBe(
      0,
    );
  });

  it('asks the approver for the second factor, then approves once', async () => {
    expect((await issue(w, 'alumni.chapters.approve', approver)).status).toBe(
      201,
    );
    as(w, approver);
    const key = randomUUID();
    const stepUp = await post(
      `/alumni/chapters/${chapterId}/approve`,
      approval(w.a),
      key,
    ).expect(403);
    expect(JSON.stringify(stepUp.body)).toContain('STEP_UP');
    as(w, approver, true);
    const approved = await post(
      `/alumni/chapters/${chapterId}/approve`,
      approval(w.a),
      key,
    ).expect(201);
    expect(approved.body.state).toBe('APPROVED');
  });

  it('lists the chapter to the named reader and to no other school or support session', async () => {
    expect((await issue(w, 'alumni.chapters.read', w.staff)).status).toBe(201);
    as(w, w.staff);
    const page = await get(`/alumni/chapters?organization_id=${w.a}`).expect(
      200,
    );
    expect(page.body.data.map((row: { id: string }) => row.id)).toEqual([
      chapterId,
    ]);
    const sibling = await get(`/alumni/chapters?organization_id=${w.b}`);
    expect([sibling.status, sibling.body.code]).toEqual([403, undefined]);
    as(w, w.other);
    await get(`/alumni/chapters?organization_id=${w.b}`).expect(403);
    as(w, w.staff);
    acting.actorSub = randomUUID();
    await get(`/alumni/chapters?organization_id=${w.a}`).expect(403);
  });

  it('J177 to J179: the holder reads an empty list; a submit has no verified receipt', async () => {
    expect(
      (await issue(w, 'alumni.outcomes.metric.read', w.staff)).status,
    ).toBe(201);
    expect((await issue(w, 'alumni.journeys.read', w.staff)).status).toBe(201);
    expect(
      (await issue(w, 'alumni.outcomes.metric.activate', w.staff)).status,
    ).toBe(201);
    as(w, w.staff, true);
    await get(
      `/alumni/outcomes/evidence/metric-values?organization_id=${w.b}`,
    ).expect(403);
    as(w, w.staff);
    const unproven = await post('/alumni/outcomes/evidence/metric-values', {
      organization_id: w.a,
      receipt_id: randomUUID(),
    }).expect(403);
    expect(JSON.stringify(unproven.body)).toContain('STEP_UP');
    as(w, w.staff, true);
    for (const family of ['metric-values', 'journeys']) {
      const listed = await get(
        `/alumni/outcomes/evidence/${family}?organization_id=${w.a}`,
      ).expect(200);
      expect(listed.body).toEqual({
        pagination: 'LIVE_KEYSET',
        data: [],
        next_cursor: null,
      });
    }
    for (const family of ['metric-values', 'geography', 'journeys']) {
      const refused = await post(`/alumni/outcomes/evidence/${family}`, {
        organization_id: w.a,
        receipt_id: randomUUID(),
      }).expect(503);
      expect(refused.body.code).toBe('ALUMNI.EVIDENCE.UNAVAILABLE');
    }
  });

  it('keeps the retired geography read and the wire routes refused to that holder', async () => {
    as(w, w.staff, true);
    await get(
      `/alumni/outcomes/evidence/geography?organization_id=${w.a}`,
    ).expect(404);
    await get(
      `/alumni/international/wire-prerequisites?organization_id=${w.a}`,
    ).expect(403);
  });

  it('answers the disabled operation in a release-restricted runtime', async () => {
    as(w, w.staff, true);
    process.env.VERCEL_ENV = 'production';
    try {
      const refused = await get(
        `/alumni/chapters?organization_id=${w.a}`,
      ).expect(404);
      expect(refused.body.code).toBe('RELEASE.OPERATION.DISABLED');
    } finally {
      delete process.env.VERCEL_ENV;
    }
  });
});
