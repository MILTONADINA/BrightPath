/**
 * Feature 88, registration policy way in (b1231): the real registration policy
 * routes, the real approver and role-grant routes and the real GET
 * /me/capabilities. Nobody has a `user_roles` row. Only SupabaseGuard is
 * replaced: it says who is signed in and builds the request snapshot with the
 * same builder the session strategy uses. Prisma is an in-memory double.
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ApproverGrantsHttpModule } from '../approver-grants/approver-grants-http.module';
import {
  ADMIN,
  END,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { SupabaseGuard } from '../auth/supabase.guard';
import { immutableSet } from '../identity/identity-requirement-gate';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import { buildProjectionAdmission } from '../release-authority/staging-projection-admission.helper';
import { UxJourneysModule } from '../ux-journeys/ux-journeys.module';
import { UniversityModule } from './university.module';

jest.setTimeout(300_000);

type Row = Record<string, unknown>;
/** The school capability the menu entry is bound to. */
const ENTRY = 'tertiary.policy.publish';
const FAMILY = 'tertiary.policy.workload';
const BASE = '/university/governance/registration-policies/workload';
const MANIFEST = ['BP-GRANT-ISSUE-001', 'BP-ENROLMENT-CREATE-001'];

let app: INestApplication;
let w: ReturnType<typeof world>;
let signedIn = ADMIN;
let actorSub: string | undefined;
/** Whether the signed-in session has a proven second factor. */
let elevated = false;

/** The ledger and projection tables the lifecycle writes. */
function ledger() {
  const rows: Row[] = [];
  const found = (where: Row) =>
    rows.filter((row) =>
      Object.entries(where).every(([key, value]) => {
        if (value === null || typeof value !== 'object')
          return row[key] === value;
        if (value instanceof Date) return row[key] === value;
        const bound = value as { lte?: Date; gt?: Date; in?: unknown[] };
        if ('not' in value) return row[key] !== value.not;
        if (bound.in) return bound.in.includes(row[key]);
        if (bound.lte) return (row[key] as Date) <= bound.lte;
        if (bound.gt) return (row[key] as Date) > bound.gt;
        throw new Error(`unmodelled filter on ${key}`);
      }),
    );
  return {
    rows,
    findMany: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(found(where)),
    ),
    findFirst: jest.fn(({ where, orderBy }: { where: Row; orderBy?: Row }) => {
      const hits = found(where);
      const column = orderBy ? Object.keys(orderBy)[0] : undefined;
      if (column) hits.sort((a, b) => Number(b[column]) - Number(a[column]));
      return Promise.resolve(hits[0] ?? null);
    }),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = {
        id: randomUUID(),
        created_at: new Date(),
        categories: [],
        load_kinds: [],
        load_maximums: [],
        transition_kinds: [],
        ...data,
      };
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
}

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  signedIn = ADMIN;
  actorSub = undefined;
  elevated = false;
  w = world();
  w.db.user_roles.rows.splice(0);
  for (const row of w.db.profiles.rows) row.organization_id = SCHOOL;
  w.seed({ organization_id: SIBLING });
  const reads = requestSnapshotReads({
    tenantId: TENANT,
    organizationId: SCHOOL,
  });
  // The snapshot's provider elevation read; other raw reads are the world's.
  const stepUp = requestSnapshotReads({
    elevations: [
      { factor_id: 'factor-1', elevated_at: new Date(), principal_epoch: 1 },
    ],
    verifiedFactor: true,
  });
  const raw = w.db.$queryRaw.getMockImplementation();
  w.db.$queryRaw.mockImplementation((query) =>
    elevated && JSON.stringify(query).includes('auth_mfa_elevations')
      ? stepUp.$queryRaw()
      : raw!(query),
  );
  Object.assign(w.db, {
    ...auditFactsFake(),
    tenants: reads.tenants,
    tenant_security_settings: reads.tenant_security_settings,
    user_sessions: reads.user_sessions,
    public_users: reads.public_users,
    // Stores GET /me/capabilities also reads; empty here.
    user_mfa: ledger(),
    tenant_owner_records: ledger(),
    tertiary_policy_facts: ledger(),
    tertiary_workload_rule_versions: ledger(),
    session_reauth_proofs: {
      findFirst: jest.fn(() =>
        Promise.resolve({ authenticated_at: new Date(), method: 'password' }),
      ),
    },
  });
  Object.assign(w.db.profiles, {
    findUnique: jest.fn(({ where }: { where: { id: string } }) =>
      Promise.resolve(
        w.db.profiles.rows.find((row) => row.id === where.id) ?? null,
      ),
    ),
  });
  const moduleRef = await Test.createTestingModule({
    imports: [
      PrismaModule,
      UniversityModule,
      ApproverGrantsHttpModule,
      RoleGrantsModule,
      UxJourneysModule,
    ],
  })
    .useMocker(() => ({}))
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideProvider(ReleaseAuthorityProfileReader)
    .useValue({ installed: () => false })
    .overrideProvider(RELEASE_ADMISSION_SET)
    .useValue({
      ...EMPTY_RELEASE_ADMISSION,
      admitted: immutableSet(MANIFEST as never[]),
      cellOverrides: {},
      projection: buildProjectionAdmission(MANIFEST),
    })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: async (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{ user: object }>();
        req.user = {
          sub: signedIn,
          tenant_id: TENANT,
          sessionId: 'session-fresh',
          actorSub,
        };
        await requestAuthorizationSnapshot(w.prisma, req, {
          subjectId: signedIn,
          sessionId: 'session-fresh',
          iat: null,
        });
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({
    logger: process.env.SPECLOG ? ['error'] : false,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});
afterEach(() => app.close());

const tick = () => {
  w.clock.now = new Date(Date.now() + 1000);
};
const as = (person: string) => {
  signedIn = person;
  return request(app.getHttpServer());
};

/** A staff grant from the school administrator, through its route. */
async function hire(person: string, school: string = SCHOOL) {
  await as(ADMIN)
    .post('/access/role-grants')
    .send({
      intent_id: randomUUID(),
      principal_id: person,
      role: 'teacher',
      organization_id: school,
    })
    .expect(201);
  tick();
}

/** The administrator names a staff member for the family, by route. */
async function nominate(person: string, school: string = SCHOOL) {
  await hire(person, school);
  await as(ADMIN)
    .post(`/access/schools/${school}/approvers`)
    .set('Idempotency-Key', randomUUID())
    .send({
      intent_id: randomUUID(),
      family: FAMILY,
      person_id: person,
      effective_to: END.toISOString(),
      reason: 'Appointed by the school board',
    })
    .expect(201);
  tick();
}

/**
 * The named permission as POST /access/schools/:id/capabilities stores it
 * (feature 30 FR-086). Seeded: that route admits a browser session with a
 * step-up only, and its own specs cover it.
 */
const permit = (person: string, school: string = SCHOOL) =>
  w.seed({
    organization_id: school,
    role: null,
    principal_id: person,
    operations: [ENTRY],
    mfa_condition: 'REQUIRED',
    granted_by: ADMIN,
    effective_to: END,
  });

const record = () => ({
  intent_id: randomUUID(),
  reason: 'Institution review',
  evidence: ['minutes-1'],
});
const draft = (person: string) =>
  as(person)
    .post(`${BASE}/drafts`)
    .send({
      ...record(),
      effective_from: '2099-01-01T00:00:00Z',
      effective_to: '2099-02-01T00:00:00Z',
      values: { max_courses: 3, max_credit_hundredths: 900 },
    });
const publish = (person: string, draftId: string) =>
  as(person)
    .post(`${BASE}/publications`)
    .send({ ...record(), draft_id: draftId });

async function menu(person: string): Promise<string[]> {
  const response = await as(person)
    .get('/me/capabilities?surface=portal&limit=100')
    .expect(200);
  return (response.body as { items: { operation_id: string }[] }).items.map(
    (item) => item.operation_id,
  );
}
const idOf = (response: request.Response) =>
  String((response.body as { id?: string; data?: { id: string } }).id);

describe('registration policy way in, over the real routes', () => {
  it('admits a drafter and a publisher named on the school approvers route', async () => {
    await nominate(PERSON);
    await nominate(OTHER);
    const made = await draft(PERSON).expect(200);
    const published = await publish(OTHER, idOf(made)).expect(200);
    expect(published.body).toMatchObject({ state: 'published' });
    expect(w.db.user_roles.rows).toHaveLength(0);
    // A nomination alone shows no entry; the named permission does.
    await expect(menu(OTHER)).resolves.not.toContain(ENTRY);
    permit(OTHER);
    await expect(menu(OTHER)).resolves.toContain(ENTRY);
  });

  it('refuses a person with no grant and offers them no entry', async () => {
    await nominate(PERSON);
    const made = await draft(PERSON).expect(200);
    await draft(OTHER).expect(403);
    await publish(OTHER, idOf(made)).expect(403);
    await expect(menu(OTHER)).resolves.not.toContain(ENTRY);
  });

  it('refuses a person named at another school only', async () => {
    await nominate(PERSON);
    await nominate(OTHER, SIBLING);
    const made = await draft(PERSON).expect(200);
    await publish(OTHER, idOf(made)).expect(403);
    await expect(menu(OTHER)).resolves.not.toContain(ENTRY);
  });

  it('refuses a support session of the named publisher', async () => {
    await nominate(PERSON);
    await nominate(OTHER);
    const made = await draft(PERSON).expect(200);
    actorSub = ADMIN;
    await publish(OTHER, idOf(made)).expect(403);
    actorSub = undefined;
    await publish(OTHER, idOf(made)).expect(200);
  });

  it('lists the six policy families to the administrator to name', async () => {
    const listed = await as(ADMIN)
      .get(`/access/schools/${SCHOOL}/approvers`)
      .expect(200);
    expect((listed.body as { families: string[] }).families).toEqual(
      expect.arrayContaining(
        [
          'workload',
          'section',
          'browse',
          'waitlist',
          'registration',
          'late_transition',
        ].map((name) => `tertiary.policy.${name}`),
      ),
    );
  });
});

describe('a holder of the named permission who is not nominated', () => {
  const drafts = () => as(OTHER).get(`${BASE}/drafts`);

  it('drafts and lists drafts with a second factor, and cannot publish', async () => {
    await nominate(PERSON);
    await hire(OTHER);
    permit(OTHER);
    elevated = true;
    const made = await draft(OTHER).expect(200);
    await drafts().expect(200);
    await publish(OTHER, idOf(made)).expect(403);
    await expect(menu(OTHER)).resolves.toContain(ENTRY);
  });

  it('is refused without a second factor', async () => {
    await hire(OTHER);
    permit(OTHER);
    await draft(OTHER).expect(403);
    await drafts().expect(403);
  });

  it('is refused when the permission is for another school', async () => {
    await hire(OTHER);
    permit(OTHER, SIBLING);
    elevated = true;
    await draft(OTHER).expect(403);
    await drafts().expect(403);
  });
});
