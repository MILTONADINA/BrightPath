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
import { approverOperation } from '../approver-grants/approver-families';
import type { Prisma } from '@prisma/client';
import { NAMED_EVIDENCE_APPROVER } from './governed-evidence/evidence-contract';
import * as holding from '../auth/role-grants/school-capability-holding.helper';
import { ApproverGrantsHttpModule } from '../approver-grants/approver-grants-http.module';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';

jest.setTimeout(180_000);

jest.mock('../auth/bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../auth/bff-request-intake.guard'),
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

// The provider's assurance read: whether THIS session proved a second factor.
jest.mock('../auth/mfa-session-proof.helper', () => ({
  ...jest.requireActual<object>('../auth/mfa-session-proof.helper'),
  loadSessionAssurance: () => {
    const proven = acting.proven && !(acting.lapses && acting.reads > 0);
    acting.reads += 1;
    return Promise.resolve({
      elevation: proven
        ? { factorId: 'factor', elevatedAt: new Date(), principalEpoch: 1 }
        : null,
      hasVerifiedFactor: proven,
    });
  },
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
  lapses: false,
  reads: 0,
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
      ApproverGrantsHttpModule,
      AlumniOutcomesModule,
    ],
    providers: [{ provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor }],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    // Stand-in: the real approver adapter needs a second, read committed
    // connection beside the serializable publication, and PGlite has one. This
    // reads the same nomination grant the product route wrote, on the writing
    // transaction.
    .overrideProvider(NAMED_EVIDENCE_APPROVER)
    .useValue({
      isNamedApprover: async (
        school: string,
        family: string,
        who: string,
        tx: Prisma.TransactionClient = prisma,
      ) =>
        (await tx.access_grants.count({
          where: {
            organization_id: school,
            principal_id: who,
            role: null,
            status: 'ACTIVE',
            operations: { equals: [approverOperation(family)] },
          },
        })) > 0,
    })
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
    lapses: false,
    reads: 0,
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
    lapses: false,
    reads: 0,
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

const intents = (tenantId: string) =>
  prisma.alumni_outcome_act_intents.count({ where: { tenant_id: tenantId } });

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
const approval = (
  organizationId: string,
  reviewed: string = reviewedDigest,
  intent: string = randomUUID(),
) => ({
  organization_id: organizationId,
  intent_id: intent,
  approval_ref: 'board-minute-4',
  reviewed_digest: reviewed,
});

let w: World;
let approver: string;
let chapterId: string;
let reviewedDigest: string;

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
    reviewedDigest = String(made.body.reviewed_digest);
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
    const path = `/alumni/chapters/${chapterId}/approve`;
    const body = approval(w.a);
    const key = body.intent_id;
    const stepUp = await post(path, body, key).expect(403);
    expect(JSON.stringify(stepUp.body)).toContain('STEP_UP');
    // The proof runs out between the guard and the write: no row, free key.
    as(w, approver, true);
    acting.lapses = true;
    await post(path, body, key).expect(403);
    // The grant is read again on the writing transaction.
    const real = holding.holdsCapability;
    const spy = jest
      .spyOn(holding, 'holdsCapability')
      .mockImplementation((...args) =>
        args[5] === prisma ? real(...args) : Promise.resolve(false),
      );
    as(w, approver, true);
    await post(path, body, key).expect(403);
    spy.mockRestore();
    as(w, approver, true);
    const stale = await post(path, approval(w.a, 'f'.repeat(64))).expect(409);
    expect(stale.body.code).toBe('ALUMNI.OUTCOMES.VERSION_CONFLICT');
    expect(await intents(w.tenantId)).toBe(0);
    as(w, approver, true);
    const approved = await post(path, body, key).expect(201);
    expect(approved.body.state).toBe('APPROVED');
    // Same intent with other content is refused, also without the header.
    as(w, approver, true);
    await request(app.getHttpServer())
      .post(path)
      .send({ ...body, approval_ref: 'another-minute' })
      .expect(409);
    as(w, approver, true);
    await request(app.getHttpServer()).post(path).send(body).expect(201);
    expect(await intents(w.tenantId)).toBe(1);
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
      intent_id: randomUUID(),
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
        intent_id: randomUUID(),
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

describe('FR-019 receipts: one holder enters, another verifies, over HTTP', () => {
  const base = '/alumni/outcomes/receipts';
  let r: World;
  let author: string;
  let enterer: string;
  let verifier: string;
  let definitionId: string;
  let receipt: { id: string; data_digest: string };

  const entry = (intent: string = randomUUID()) => ({
    organization_id: r.a,
    intent_id: intent,
    family: 'METRIC_VALUES',
    definition_id: definitionId,
    reason_code: 'FIRST_RECORD',
  });
  const act = (digest?: string) => ({
    organization_id: r.a,
    intent_id: randomUUID(),
    ...(digest && { reviewed_digest: digest }),
  });
  const count = () =>
    prisma.alumni_evidence_receipts.count({
      where: { tenant_id: r.tenantId },
    });

  /** School records: 11 in a job, 11 with an ended job, 11 with none. */
  async function records(): Promise<void> {
    for (let i = 0; i < 33; i += 1) {
      const student = await prisma.students.create({
        data: {
          tenant_id: r.tenantId,
          organization_id: r.a,
          first_name: 'Fixture',
          last_name: `Alumnus ${i}`,
          admission_number: `R-${i}`,
        },
      });
      const alumnus = await prisma.alumni.create({
        data: {
          tenant_id: r.tenantId,
          organization_id: r.a,
          student_id: student.id,
          graduation_year: 2020,
        },
      });
      await prisma.alumni_field_visibility_grants.create({
        data: {
          tenant_id: r.tenantId,
          organization_id: r.a,
          alumni_id: alumnus.id,
          field: 'EMPLOYER',
          audience: 'STAFF',
          purpose: 'RESEARCH',
          window_start: new Date(Date.now() - DAY),
          window_end: new Date(Date.now() + 365 * DAY),
          version: 1,
          intent_id: randomUUID(),
        },
      });
      if (i < 22) {
        await prisma.alumni_employment.create({
          data: {
            tenant_id: r.tenantId,
            alumni_id: alumnus.id,
            company_name: 'Fixture Ltd',
            is_current: i < 11,
          },
        });
      }
    }
  }

  beforeAll(async () => {
    r = await world();
    author = await person(r.tenantId, [r.a]);
    enterer = await person(r.tenantId, [r.a]);
    verifier = await person(r.tenantId, [r.a]);
    for (const holder of [author, enterer, verifier]) {
      expect(
        (await issue(r, 'alumni.outcomes.metric.activate', holder)).status,
      ).toBe(201);
    }
    await signIn(r.tenantId, r.admin);
    await post(`/access/schools/${r.a}/approvers`, {
      intent_id: randomUUID(),
      family: 'METRIC_VALUES',
      person_id: verifier,
      effective_to: new Date(Date.now() + 30 * DAY).toISOString(),
      reason: 'Named by the head of school',
    }).expect(201);
    as(r, author, true);
    const made = await post('/alumni/outcomes/metrics', {
      organization_id: r.a,
      intent_id: randomUUID(),
      name: 'In recorded employment',
      event_inventory_ref: 'alumni employment records',
      purpose: 'RESEARCH',
      legal_basis_ref: 'basis-1',
      population: 'alumni of the school',
      denominator_rule: 'alumni who consented',
      nonresponse_rule: 'no job recorded',
      window: 'current',
      retention: 'one year',
      min_cohort: 10,
      access_rule: 'staff',
      correction_route: 'office',
      kill_switch_owner_ref: 'head',
    }).expect(201);
    definitionId = String(made.body.id);
    await records();
  });

  it('refuses entry without the grant, by label, other school or support', async () => {
    const labelled = await person(r.tenantId, [r.a]);
    await prisma.user_roles.create({
      data: {
        user_id: labelled,
        tenant_id: r.tenantId,
        organization_id: r.a,
        role: 'admin',
      },
    });
    for (const who of [r.staff, labelled]) {
      as(r, who, true);
      await post(base, entry()).expect(403);
    }
    as(r, enterer, true);
    await post(base, { ...entry(), organization_id: r.b }).expect(403);
    acting.actorSub = randomUUID();
    await post(base, entry()).expect(403);
    // A holder of the same capability in another tenant.
    const outsider = await person(w.tenantId, [w.a]);
    expect(
      (await issue(w, 'alumni.outcomes.metric.activate', outsider)).status,
    ).toBe(201);
    as(w, outsider, true);
    await post(base, entry()).expect(403);
    expect(await count()).toBe(0);
  });

  it('asks for the second factor, also when it lapses after the guard', async () => {
    const body = entry();
    const key = randomUUID();
    as(r, enterer);
    const first = await post(base, body, key).expect(403);
    expect(JSON.stringify(first.body)).toContain('STEP_UP');
    as(r, enterer, true);
    acting.lapses = true;
    const lapsed = await post(base, body, key).expect(403);
    expect(JSON.stringify(lapsed.body)).toContain('STEP_UP');
    expect(await count()).toBe(0);
    as(r, enterer, true);
    const entered = await post(base, body, key).expect(201);
    receipt = entered.body;
    expect(entered.body.status).toBe('ENTERED');
    // The same intent again, with and without the header.
    as(r, enterer, true);
    await post(base, body).expect(201);
    expect(await count()).toBe(1);
    as(r, enterer, true);
    const reused = await post(base, { ...body, reason_code: 'REFRESH' });
    expect(reused.status).toBe(409);
  });

  it('reads the grant again inside the writing transaction', async () => {
    const real = holding.holdsCapability;
    const spy = jest
      .spyOn(holding, 'holdsCapability')
      .mockImplementation((...args) =>
        args[5] === prisma ? real(...args) : Promise.resolve(false),
      );
    as(r, enterer, true);
    const body = entry();
    const key = randomUUID();
    await post(base, body, key).expect(403);
    spy.mockRestore();
    expect(await count()).toBe(1);
    // Nothing was written, so the same key now enters, and that receipt is newest.
    as(r, enterer, true);
    receipt = (await post(base, body, key).expect(201)).body;
    expect(await count()).toBe(2);
    // Another person cannot take over the recorded intent.
    as(r, author, true);
    await post(base, body).expect(409);
  });

  it('verifies only by another named approver at the reviewed digest', async () => {
    const path = `${base}/${receipt.id}/verify`;
    // Naming the enterer and the measure's author as approvers does not let them.
    await signIn(r.tenantId, r.admin);
    for (const person_id of [enterer, author]) {
      await post(`/access/schools/${r.a}/approvers`, {
        intent_id: randomUUID(),
        family: 'METRIC_VALUES',
        person_id,
        effective_to: new Date(Date.now() + 30 * DAY).toISOString(),
        reason: 'Named by the head of school',
      }).expect(201);
    }
    as(r, enterer, true);
    await post(path, act(receipt.data_digest)).expect(403);
    as(r, author, true);
    await post(path, act(receipt.data_digest)).expect(403);
    as(r, verifier, true);
    // The refusal wrote nothing and left its key free for the right digest.
    const key = randomUUID();
    const body = act('0'.repeat(64));
    await post(path, body, key).expect(409);
    const done = await post(
      path,
      { ...body, reviewed_digest: receipt.data_digest },
      key,
    ).expect(201);
    expect(done.body.status).toBe('VERIFIED');
  });

  it('submits, then publishes by a person who is not an author', async () => {
    const path = '/alumni/outcomes/evidence/metric-values';
    as(r, enterer, true);
    await post(path, { ...act(), receipt_id: receipt.id }).expect(201);
    as(r, enterer, true);
    await post(
      `${path}/${receipt.id}/publish`,
      act(receipt.data_digest),
    ).expect(403);
    as(r, verifier, true);
    const key = randomUUID();
    const body = act(receipt.data_digest);
    const out = await post(`${path}/${receipt.id}/publish`, body, key).expect(
      201,
    );
    expect(out.body.state).toBe('AVAILABLE');
    const values = await prisma.alumni_metric_values.findFirst({
      where: { tenant_id: r.tenantId, id: receipt.id },
    });
    expect([
      String(values?.numerator),
      String(values?.denominator),
      values?.nonresponse_count,
    ]).toEqual(['11', '33', 11]);
    // The stored answer goes only to a person who still holds the grant.
    await prisma.access_grants.updateMany({
      where: {
        tenant_id: r.tenantId,
        principal_id: verifier,
        role: null,
        operations: { has: 'alumni.outcomes.metric.activate' },
      },
      data: { status: 'REVOKED' },
    });
    as(r, verifier, true);
    await post(`${path}/${receipt.id}/publish`, body, key).expect(403);
  });

  it('refuses a verification once the records changed', async () => {
    as(r, enterer, true);
    const next = await post(base, entry()).expect(201);
    await prisma.alumni_employment.updateMany({
      where: { tenant_id: r.tenantId, is_current: true },
      data: { is_current: false },
    });
    // The verifier's capability was revoked above: a second approver verifies.
    const second = await person(r.tenantId, [r.a]);
    expect(
      (await issue(r, 'alumni.outcomes.metric.activate', second)).status,
    ).toBe(201);
    await signIn(r.tenantId, r.admin);
    await post(`/access/schools/${r.a}/approvers`, {
      intent_id: randomUUID(),
      family: 'METRIC_VALUES',
      person_id: second,
      effective_to: new Date(Date.now() + 30 * DAY).toISOString(),
      reason: 'Named by the head of school',
    }).expect(201);
    as(r, second, true);
    const refused = await post(
      `${base}/${next.body.id}/verify`,
      act(next.body.data_digest),
    ).expect(409);
    expect(refused.body.code).toMatch(/ALUMNI\./);
  });

  it('lists receipts and measures to the holder of this school only', async () => {
    as(r, enterer, true);
    const list = await get(`${base}?organization_id=${r.a}`).expect(200);
    expect(list.body.data.length).toBe(3);
    const measures = await get(
      `${base}/measures?organization_id=${r.a}`,
    ).expect(200);
    expect(measures.body.data).toHaveLength(1);
    await get(`${base}?organization_id=${r.b}`).expect(403);
  });
});

describe('metric withdrawal and kill switch: one intent, authority read again', () => {
  let m: World;
  let author: string;
  let holder: string;
  let metricId: string;

  const path = (act: 'withdraw' | 'kill-switch') =>
    `/alumni/outcomes/metrics/${metricId}/${act}`;
  const withdrawal = (organizationId: string, version = 2) => ({
    organization_id: organizationId,
    intent_id: randomUUID(),
    expected_version: version,
    reason_code: 'CORRECTION_ISSUED',
    correction_ref: 'COR-1',
  });
  const kill = () => ({
    organization_id: m.a,
    intent_id: randomUUID(),
    expected_version: 1,
  });

  beforeAll(async () => {
    m = await world();
    author = await person(m.tenantId, [m.a]);
    holder = await person(m.tenantId, [m.a]);
    for (const [capability, who] of [
      ['alumni.outcomes.metric.activate', author],
      ['alumni.outcomes.metric.withdraw', holder],
      ['alumni.outcomes.metric.kill_switch', holder],
      ['alumni.outcomes.metric.read', holder],
    ]) {
      expect((await issue(m, capability, who)).status).toBe(201);
    }
    as(m, author, true);
    const made = await post('/alumni/outcomes/metrics', {
      organization_id: m.a,
      intent_id: randomUUID(),
      name: 'Further study',
      event_inventory_ref: 'inventory',
      purpose: 'RESEARCH',
      legal_basis_ref: 'basis',
      population: 'alumni',
      denominator_rule: 'consented',
      nonresponse_rule: 'separate',
      window: 'current',
      retention: 'one year',
      min_cohort: 10,
      access_rule: 'staff',
      correction_route: 'office',
      kill_switch_owner_ref: 'head',
    }).expect(201);
    metricId = String(made.body.id);
  });

  it('lists the metric to the reader only, and never another school', async () => {
    as(m, holder, true);
    const listed = await get(
      `/alumni/outcomes/metrics?organization_id=${m.a}`,
    ).expect(200);
    expect(listed.body.data).toEqual([
      {
        id: metricId,
        name: 'Further study',
        state: 'ACTIVE',
        version: 1,
        kill_switch_engaged: false,
      },
    ]);
    await get(`/alumni/outcomes/metrics?organization_id=${m.b}`).expect(403);
    as(m, author, true);
    await get(`/alumni/outcomes/metrics?organization_id=${m.a}`).expect(403);
    await get(`/alumni/outcomes/cohorts?organization_id=${m.a}`).expect(403);
  });

  it('refuses no grant, label, other school, other tenant and support', async () => {
    const labelled = await person(m.tenantId, [m.a]);
    await prisma.user_roles.create({
      data: {
        user_id: labelled,
        tenant_id: m.tenantId,
        organization_id: m.a,
        role: 'admin',
      },
    });
    for (const who of [m.staff, labelled, author]) {
      as(m, who, true);
      await post(path('kill-switch'), kill()).expect(403);
    }
    as(m, holder, true);
    await post(path('kill-switch'), {
      ...kill(),
      organization_id: m.b,
    }).expect(403);
    acting.actorSub = randomUUID();
    await post(path('kill-switch'), kill()).expect(403);
    const outsider = await person(w.tenantId, [w.a]);
    expect(
      (await issue(w, 'alumni.outcomes.metric.kill_switch', outsider)).status,
    ).toBe(201);
    as(w, outsider, true);
    await post(path('kill-switch'), { ...kill(), organization_id: w.a }).expect(
      404,
    );
    expect(await intents(m.tenantId)).toBe(0);
  });

  it.each(['kill-switch', 'withdraw'] as const)(
    '%s: second factor, live grant, one intent, guarded replay',
    async (act) => {
      const body = act === 'kill-switch' ? kill() : withdrawal(m.a);
      const key = body.intent_id;
      as(m, holder);
      const unproven = await post(path(act), body, key).expect(403);
      expect(JSON.stringify(unproven.body)).toContain('STEP_UP');
      as(m, holder, true);
      acting.lapses = true;
      await post(path(act), body, key).expect(403);
      const real = holding.holdsCapability;
      const spy = jest
        .spyOn(holding, 'holdsCapability')
        .mockImplementation((...args) =>
          args[5] === prisma ? real(...args) : Promise.resolve(false),
        );
      as(m, holder, true);
      await post(path(act), body, key).expect(403);
      spy.mockRestore();
      const before = await intents(m.tenantId);
      as(m, holder, true);
      const done = await post(path(act), body, key).expect(201);
      as(m, holder, true);
      await request(app.getHttpServer())
        .post(path(act))
        .send({ ...body, expected_version: 9 })
        .expect(409);
      as(m, holder, true);
      const again = await request(app.getHttpServer())
        .post(path(act))
        .send(body)
        .expect(201);
      expect(again.body).toEqual(done.body);
      expect(await intents(m.tenantId)).toBe(before + 1);
    },
  );

  it('gives no stored answer once the grant is withdrawn', async () => {
    const body = withdrawal(m.a, 3);
    as(m, holder, true);
    await post(path('withdraw'), body, body.intent_id).expect(201);
    await prisma.access_grants.updateMany({
      where: { tenant_id: m.tenantId, principal_id: holder, role: null },
      data: {
        effective_from: new Date(Date.now() - 2 * DAY),
        effective_to: new Date(Date.now() - DAY),
      },
    });
    as(m, holder, true);
    await post(path('withdraw'), body, body.intent_id).expect(403);
  });
});

describe('FR-021 journey records: published only with three verified evidences', () => {
  const base = '/alumni/outcomes/journey-records';
  const evidence = '/alumni/outcomes/evidence/journeys';
  let j: World;
  let enterer: string;
  let verifier: string;

  const record = (journey: string, extra: object = {}) => ({
    organization_id: j.a,
    intent_id: randomUUID(),
    journey,
    consent_statement: 'consent form checked',
    privacy_statement: 'privacy notice checked',
    recovery_statement: 'restore rehearsed',
    valid_until: new Date(Date.now() + 90 * DAY).toISOString(),
    ...extra,
  });
  const act = (extra: object = {}) => ({
    organization_id: j.a,
    intent_id: randomUUID(),
    ...extra,
  });
  const rows = () =>
    prisma.alumni_journey_records.count({ where: { tenant_id: j.tenantId } });
  const published = () =>
    prisma.alumni_evidence_publications.count({
      where: { tenant_id: j.tenantId, family: 'JOURNEY' },
    });

  beforeAll(async () => {
    j = await world();
    enterer = await person(j.tenantId, [j.a]);
    verifier = await person(j.tenantId, [j.a]);
    for (const holder of [enterer, verifier]) {
      expect(
        (await issue(j, 'alumni.outcomes.metric.activate', holder)).status,
      ).toBe(201);
    }
    expect((await issue(j, 'alumni.journeys.read', enterer)).status).toBe(201);
    await signIn(j.tenantId, j.admin);
    await post(`/access/schools/${j.a}/approvers`, {
      intent_id: randomUUID(),
      family: 'JOURNEY',
      person_id: verifier,
      effective_to: new Date(Date.now() + 30 * DAY).toISOString(),
      reason: 'Named by the head of school',
    }).expect(201);
  });

  /** Enter, verify and submit; returns the record as entered. */
  async function submitted(journey: string, extra: object = {}) {
    as(j, enterer, true);
    const made = await post(base, record(journey, extra)).expect(201);
    const { id, record_digest } = made.body as {
      id: string;
      record_digest: string;
    };
    as(j, verifier, true);
    await post(
      `${base}/${id}/verify`,
      act({ reviewed_digest: record_digest }),
    ).expect(201);
    as(j, enterer, true);
    return { id, record_digest };
  }
  const publish = (id: string, digest: string) => {
    as(j, verifier, true);
    return post(`${evidence}/${id}/publish`, act({ reviewed_digest: digest }));
  };

  it('refuses entry without the grant, by label, other school, other tenant, support or step-up', async () => {
    const labelled = await person(j.tenantId, [j.a]);
    await prisma.user_roles.create({
      data: {
        user_id: labelled,
        tenant_id: j.tenantId,
        organization_id: j.a,
        role: 'admin',
      },
    });
    for (const who of [j.staff, labelled]) {
      as(j, who, true);
      await post(base, record('DIRECTORY')).expect(403);
    }
    as(j, enterer, true);
    await post(base, record('DIRECTORY', { organization_id: j.b })).expect(403);
    acting.actorSub = randomUUID();
    await post(base, record('DIRECTORY')).expect(403);
    const outsider = await person(w.tenantId, [w.a]);
    expect(
      (await issue(w, 'alumni.outcomes.metric.activate', outsider)).status,
    ).toBe(201);
    as(w, outsider, true);
    await post(base, record('DIRECTORY')).expect(403);
    as(j, enterer);
    const unproven = await post(base, record('DIRECTORY')).expect(403);
    expect(JSON.stringify(unproven.body)).toContain('STEP_UP');
    expect(await rows()).toBe(0);
  });

  it('reads the authority again in the writing transaction and keeps one intent', async () => {
    const body = record('DIRECTORY');
    as(j, enterer, true);
    acting.lapses = true;
    await post(base, body, body.intent_id).expect(403);
    const real = holding.holdsCapability;
    const spy = jest
      .spyOn(holding, 'holdsCapability')
      .mockImplementation((...args) =>
        args[5] === prisma ? real(...args) : Promise.resolve(false),
      );
    as(j, enterer, true);
    await post(base, body, body.intent_id).expect(403);
    spy.mockRestore();
    expect(await rows()).toBe(0);
    as(j, enterer, true);
    const made = await post(base, body, body.intent_id).expect(201);
    as(j, enterer, true);
    const again = await request(app.getHttpServer())
      .post(base)
      .send(body)
      .expect(201);
    expect(again.body.id).toBe(made.body.id);
    as(j, enterer, true);
    await request(app.getHttpServer())
      .post(base)
      .send({ ...body, journey: 'CONTACT' })
      .expect(409);
    expect(await rows()).toBe(1);
  });

  it('never lets the enterer verify or publish their own record', async () => {
    as(j, enterer, true);
    const made = await post(base, record('CONTACT')).expect(201);
    const path = `${base}/${String(made.body.id)}/verify`;
    const reviewed_digest = String(made.body.record_digest);
    as(j, enterer, true);
    await post(path, act({ reviewed_digest })).expect(403);
    as(j, verifier, true);
    await post(path, act({ reviewed_digest: 'f'.repeat(64) })).expect(409);
    const one = await submitted('APPLICATION');
    await post(evidence, act({ receipt_id: one.id })).expect(201);
    as(j, enterer, true);
    await post(
      `${evidence}/${one.id}/publish`,
      act({ reviewed_digest: one.record_digest }),
    ).expect(403);
  });

  it('refuses publication of an unverified or incomplete record', async () => {
    as(j, enterer, true);
    const unverified = await post(base, record('CAPACITY')).expect(201);
    as(j, enterer, true);
    await post(
      evidence,
      act({ receipt_id: String(unverified.body.id) }),
    ).expect(503);
    for (const missing of [
      'consent_statement',
      'privacy_statement',
      'recovery_statement',
    ]) {
      const partial = await submitted('PAYMENT', { [missing]: undefined });
      await post(evidence, act({ receipt_id: partial.id })).expect(503);
    }
    expect(await published()).toBe(0);
  });

  it.each([
    ['CONSENT', 'WITHDRAWN'],
    ['PRIVACY', 'ENDED'],
    ['RECOVERY', 'WITHDRAWN'],
  ])(
    'refuses publication once %s is %s, also after submission',
    async (kind, reason) => {
      const one = await submitted('COMMUNICATION');
      await post(evidence, act({ receipt_id: one.id })).expect(201);
      as(j, enterer, true);
      await post(
        `${base}/${one.id}/end`,
        act({ evidence: kind, reason }),
      ).expect(201);
      await publish(one.id, one.record_digest).expect(503);
      expect(await published()).toBe(0);
    },
  );

  it('publishes a complete record, and stops showing it once withdrawn', async () => {
    const one = await submitted('CONTRIBUTION');
    await post(evidence, act({ receipt_id: one.id })).expect(201);
    await publish(one.id, one.record_digest).expect(201);
    as(j, enterer, true);
    const shown = await get(`/alumni/journeys?organization_id=${j.a}`).expect(
      200,
    );
    expect(shown.body.data).toEqual([
      expect.objectContaining({
        journey: 'CONTRIBUTION',
        surface: 'PORTAL',
        effective_mode: 'CONNECTED_ONLY',
      }),
    ]);
    expect(
      shown.body.claims_on_page.filter(
        (claim: { supported: boolean }) => claim.supported,
      ),
    ).toEqual([]);
    as(j, enterer, true);
    await post(
      `${base}/${one.id}/end`,
      act({ evidence: 'CONSENT', reason: 'WITHDRAWN' }),
    ).expect(201);
    as(j, enterer, true);
    const after = await get(`/alumni/journeys?organization_id=${j.a}`).expect(
      200,
    );
    expect(after.body.data).toEqual([]);
  });
});
