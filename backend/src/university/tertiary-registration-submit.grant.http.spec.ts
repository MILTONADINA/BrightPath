/**
 * J071 (feature 88 FR-003/FR-005; PROVISIONAL, OQ-SCREENS-88-1): a course
 * registration is submitted and evaluated only by a holder of the named grant
 * TERTIARY_REGISTRATION_SUBMIT at the offerings' school, with a proven second
 * factor, read again in the writing transaction. A role label admits nobody.
 * The learner's own path stays excluded (LB-08). Real module and RolesGuard;
 * SupabaseGuard only says who is signed in; Prisma is an in-memory double.
 */
import {
  Logger,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { tertiaryRegistrationReplayView } from './university-registration-grant.helper';
import {
  buildTertiaryPrisma,
  matches,
  type Row,
  type Tables,
} from './university-tertiary-prisma.spec-helper';
import { UniversityModule } from './university.module';

const CAPABILITY = 'TERTIARY_REGISTRATION_SUBMIT';
const PERSON = 'd0000000-0000-4000-8000-00000000000d';
const SECOND = 'e0000000-0000-4000-8000-00000000000e';
const OTHER_TENANT = 'f0000000-0000-4000-8000-00000000000f';
const uuid = (c: string) =>
  `${c.repeat(8)}-${c.repeat(4)}-4${c.repeat(3)}-8${c.repeat(3)}-${c.repeat(12)}`;
const TENANT = uuid('1');
const SCHOOL = uuid('2');
const OTHER_SCHOOL = uuid('3');
const YEAR = uuid('4');
const LEARNER = uuid('5');
const LEARNER_TWO = uuid('6');
const OFF_A = uuid('a');
const OFF_B = uuid('b');
const ACC = 'acc-1';
const AUTHORITY = 'disability_services_office';
const PERIOD = 'tertiary-2026-s1';

const offering = (
  id: string,
  code: string,
  over: Record<string, unknown> = {},
) => ({
  id,
  tenant_id: TENANT,
  academic_year_id: YEAR,
  semester: 1,
  is_active: true,
  organization_id: SCHOOL,
  max_enrollment: 2,
  courses: { course_code: code },
  ...over,
});

const evidence = (course: string, version = 1) => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  student_id: LEARNER,
  course_key: course,
  achievement_version: version,
  grade_state: 'published',
  passed: true,
  transfer_equivalency_id: null,
  transfer_corrected: false,
});

function fixture(): Tables {
  return {
    students: [LEARNER, LEARNER_TWO].map((id) => ({
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
    })),
    semesters: [
      {
        tenant_id: TENANT,
        academic_year_id: YEAR,
        semester_number: 1,
        registration_start: new Date('2020-01-01'),
        add_drop_deadline: new Date('2099-12-31'),
      },
    ],
    course_offerings: [offering(OFF_A, 'MTH201'), offering(OFF_B, 'PHY201')],
    tertiary_registration_policies: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 1,
        load_limits: { credit: 10 },
        accommodation_authority: AUTHORITY,
        effective_from: new Date('2020-01-01'),
      },
    ],
    tertiary_catalogue_publications: [
      { tenant_id: TENANT, organization_id: SCHOOL, publication_version: 2 },
    ],
    tertiary_course_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'MTH201',
        version: 1,
        prerequisites: ['MTH101'],
        corequisites: [],
        load_units: { credit: 3 },
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'PHY201',
        version: 1,
        prerequisites: [],
        corequisites: [],
        load_units: { credit: 4 },
      },
    ],
    tertiary_achievement_evidence: [evidence('MTH101')],
    tertiary_prerequisite_waivers: [],
    tertiary_offering_publications: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFF_A,
        period_key: PERIOD,
        period_version: 1,
        slot_starts_at: new Date('2026-11-10T08:00:00Z'),
        slot_ends_at: new Date('2026-11-10T10:00:00Z'),
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFF_B,
        period_key: PERIOD,
        period_version: 1,
        slot_starts_at: new Date('2026-11-10T10:00:00Z'),
        slot_ends_at: new Date('2026-11-10T12:00:00Z'),
      },
    ],
    tertiary_academic_period_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        period_key: PERIOD,
        version: 1,
        timezone: 'Africa/Accra',
        registration_start: new Date('2020-01-01'),
        registration_end: new Date('2099-12-30'),
        add_drop_end: new Date('2099-12-31'),
      },
    ],
    tertiary_registration_accommodations: [
      {
        id: ACC,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
        offering_id: OFF_A,
        policy_version: 1,
        authority: AUTHORITY,
        status: 'approved',
        approved_by: 'officer-1',
        approved_at: new Date('2026-01-01T00:00:00Z'),
        expires_at: new Date('2099-12-31T00:00:00Z'),
        consumed_aggregate_id: null,
      },
    ],
    tertiary_registration_aggregates: [],
    tertiary_registration_transitions: [],
    tertiary_course_reservations: [],
    audit_logs: [],
  };
}

const grantRow = (over: Row = {}): Row => ({
  id: 'grant-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  role: null,
  operations: [CAPABILITY],
  purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: new Date('2020-01-01T00:00:00Z'),
  effective_to: null,
  ...over,
});

/** The grant-store reads use `has`, `AND` and `isEmpty`, which the tertiary double does not model. */
const holds = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND') return (condition as Row[]).every((c) => holds(row, c));
    if (key === 'OR') return (condition as Row[]).some((c) => holds(row, c));
    const value = row[key] ?? null;
    const c = condition as { has?: unknown; in?: unknown[] } | null;
    if (c && typeof c === 'object' && 'has' in c)
      return (value as unknown[]).includes(c.has);
    if (c && typeof c === 'object' && 'in' in c)
      return (c.in as unknown[]).includes(value);
    if (c && typeof c === 'object' && !(c instanceof Date)) return true;
    return matches(row, { [key]: condition });
  });

const table = (rows: Row[]) => {
  const found = (q: { where?: Row; take?: number } = {}) =>
    rows.filter((r) => holds(r, q.where)).slice(0, q.take);
  return {
    rows,
    findMany: (q?: { where?: Row; take?: number }) => Promise.resolve(found(q)),
    findFirst: (q?: { where?: Row }) => Promise.resolve(found(q)[0] ?? null),
  };
};

function world(session: { proven: boolean; actor?: string; roles?: string[] }) {
  const tables = fixture();
  const base = buildTertiaryPrisma(tables);
  const actor = session.actor ?? PERSON;
  const live = { proven: session.proven, onLock: () => {} };
  const elevation = () =>
    live.proven
      ? [{ factor_id: 'factor-1', elevated_at: new Date(), principal_epoch: 1 }]
      : [];
  const reads = requestSnapshotReads({
    tenantId: TENANT,
    elevations: session.proven ? elevation() : [],
    verifiedFactor: true,
    roles: (session.roles ?? []).map((role) => ({
      role,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    })),
  });
  const school = (id: string): Row => ({
    id,
    tenant_id: TENANT,
    type: 'school',
    is_active: true,
    archived_at: null,
    parent_organization_id: null,
    schools: { tenant_id: TENANT, is_active: true },
  });
  // A named grant counts only for a staff member of the school.
  const staff = (principal: string) =>
    grantRow({
      id: `staff-${principal}`,
      principal_id: principal,
      role: 'teacher',
      operations: [],
    });
  const grants = table([staff(PERSON), staff(SECOND)]);
  const revocations = table([]);
  const stored: Row = {
    user_roles: reads.user_roles,
    access_grants: grants,
    access_grant_revocations: revocations,
    organizations: table([school(SCHOOL), school(OTHER_SCHOOL)]),
    profiles: {
      ...reads.profiles,
      findFirst: () => Promise.resolve({ status: 'active', archived_at: null }),
    },
  };
  const within = (tx: object) =>
    new Proxy(tx as Record<string, unknown>, {
      get: (target, name: string) => {
        if (name === '$queryRaw')
          return (strings: unknown) => {
            const sql = JSON.stringify(strings);
            if (sql.includes('auth_mfa_elevations'))
              return Promise.resolve(elevation());
            if (sql.includes('FOR UPDATE')) live.onLock();
            return Promise.resolve([]);
          };
        return name in stored ? stored[name] : target[name];
      },
    });
  const prisma = new Proxy(base as unknown as Record<string, unknown>, {
    get: (target, name: string) => {
      if (name === '$transaction')
        return (fn: (tx: unknown) => Promise<unknown>, options?: object) =>
          base.$transaction((tx) => fn(within(tx)), options);
      if (name in stored) return stored[name];
      return name in reads ? reads[name as keyof typeof reads] : target[name];
    },
  });
  return { tables, prisma, grants, revocations, live, actor };
}

let app: INestApplication;
let w: ReturnType<typeof world>;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
afterEach(() => app?.close());

async function start(
  session: Parameters<typeof world>[0] = { proven: true },
  user: object = {},
) {
  w = world(session);
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule, UniversityModule],
  })
    .useMocker((token) => (token === AuditService ? {} : undefined))
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: w.actor,
          tenant_id: TENANT,
          sessionId: 'session-1',
          ...user,
        };
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
}

const body = (over: Row = {}) => ({
  intent_id: 'intent-1',
  student_id: LEARNER,
  academic_year_id: YEAR,
  semester: 1,
  base_version: 0,
  all_or_none: true,
  offering_ids: [OFF_A, OFF_B],
  validated_versions: { catalogue: 2, achievement: 1, timetable: 2 },
  ...over,
});
const submit = (over: Row = {}) =>
  request(app.getHttpServer())
    .post('/tertiary/registrations/submit')
    .send(body(over));
const commit = () => {
  const { validated_versions: _unused, ...plain } = body();
  return request(app.getHttpServer())
    .post('/tertiary/registrations')
    .send(plain);
};
const evaluate = () => {
  const { student_id, academic_year_id, semester, offering_ids } = body();
  return request(app.getHttpServer())
    .post('/tertiary/registrations/evaluate')
    .send({ student_id, academic_year_id, semester, offering_ids });
};
const writes = () =>
  (w.tables.tertiary_registration_aggregates.length ?? 0) +
  (w.tables.tertiary_course_reservations.length ?? 0);
const revoke = () =>
  w.revocations.rows.push({ tenant_id: TENANT, grant_id: 'grant-1' });

describe('J071 course registration by the stored grant', () => {
  it('a holder with no role label evaluates, then submits', async () => {
    await start();
    w.grants.rows.push(grantRow());
    await evaluate().expect(200);
    await submit().expect(200);
    expect(w.tables.tertiary_registration_aggregates).toHaveLength(1);
    expect(w.tables.tertiary_course_reservations).toHaveLength(2);
  });

  it.each(['admin', 'registrar'])(
    'the %s label with no grant admits nobody, to either route',
    async (role) => {
      await start({ proven: true, roles: [role] });
      await evaluate().expect(403);
      await submit().expect(403);
      await commit().expect(403);
      expect(writes()).toBe(0);
    },
  );

  it.each([
    ['another school', { organization_id: OTHER_SCHOOL }],
    ['another tenant', { tenant_id: OTHER_TENANT }],
  ])('a grant of %s admits nobody here', async (_name, over) => {
    await start();
    w.grants.rows.push(grantRow(over));
    const response = await submit();
    expect([403, 404]).toContain(response.status);
    expect(writes()).toBe(0);
  });

  it('refuses a support session although the subject holds the grant', async () => {
    await start({ proven: true }, { actorSub: SECOND });
    w.grants.rows.push(grantRow());
    await submit().expect(403);
    expect(writes()).toBe(0);
  });

  it('asks for step-up when the session has no proven second factor', async () => {
    await start({ proven: false });
    w.grants.rows.push(grantRow());
    const response = await submit().expect(403);
    expect(JSON.stringify(response.body)).toContain('STEP_UP');
    expect(writes()).toBe(0);
  });

  it('fault 1: a grant revoked while the offering lock is waited for refuses with no row', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.live.onLock = revoke;
    await submit().expect(403);
    expect(writes()).toBe(0);
  });

  it('fault 1: a second factor that ran out during the wait refuses, and the same intent works after step-up', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.live.onLock = () => {
      w.live.proven = false;
    };
    const response = await submit().expect(403);
    expect(JSON.stringify(response.body)).toContain('STEP_UP');
    expect(writes()).toBe(0);
    w.live.onLock = () => {};
    w.live.proven = true;
    await submit().expect(200);
  });

  it('fault 2: a stored answer is not replayed after the grant ended', async () => {
    await start();
    w.grants.rows.push(grantRow());
    const first = await submit().expect(200);
    revoke();
    await submit().expect(403);
    const view = tertiaryRegistrationReplayView(
      w.prisma as never,
      TENANT,
      first.body,
      {
        user: { sub: PERSON, tenant_id: TENANT, sessionId: 'session-1' },
      } as never,
    );
    await expect(view).rejects.toMatchObject({ status: 403 });
  });

  it('fault 3: a predicate refusal is marked as having had no effect', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.tables.tertiary_achievement_evidence.length = 0;
    const { UniversityRegistrationSubmitService } =
      await import('./university-registration-submit.service');
    const refused = app.get(UniversityRegistrationSubmitService).submit(
      {
        tenantId: TENANT,
        userId: PERSON,
        sessionId: 'session-1',
        roleRows: [
          { role: 'school_capability_holder', organization_id: SCHOOL },
        ],
        organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
      },
      body({
        validated_versions: { catalogue: 2, achievement: 0, timetable: 2 },
      }) as never,
    );
    await expect(refused).rejects.toMatchObject({ provenNoEffect: true });
    expect(writes()).toBe(0);
  });

  it('the plain commit admits the grant holder, and never for their own record', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.tables.students[0].profile_id = PERSON;
    await commit().expect(403);
    expect(writes()).toBe(0);
    w.tables.students[0].profile_id = null;
    await commit().expect(200);
    expect(w.tables.tertiary_registration_aggregates).toHaveLength(1);
  });

  it('the plain commit reads the grant again after the offering lock', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.live.onLock = revoke;
    await commit().expect(403);
    expect(writes()).toBe(0);
  });

  it.each([SCHOOL, OTHER_SCHOOL])(
    'a holder at two schools registers only under the offering school (%s revoked)',
    async (revoked) => {
      await start();
      w.grants.rows.push(
        grantRow(),
        grantRow({ id: 'grant-9', organization_id: OTHER_SCHOOL }),
        grantRow({
          id: 'staff-other',
          organization_id: OTHER_SCHOOL,
          role: 'teacher',
          operations: [],
        }),
      );
      w.revocations.rows.push({
        tenant_id: TENANT,
        grant_id: revoked === SCHOOL ? 'grant-1' : 'grant-9',
      });
      await submit().expect(revoked === SCHOOL ? 403 : 200);
    },
  );

  it('is not admitted to a production release runtime', async () => {
    await start();
    w.grants.rows.push(grantRow());
    const marker = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const response = await submit().expect(404);
      expect(JSON.stringify(response.body)).toContain(
        'RELEASE.OPERATION.DISABLED',
      );
    } finally {
      process.env.NODE_ENV = marker;
    }
  });

  it('a holder who is the learner never submits their own registration', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.tables.students[0].profile_id = PERSON;
    const response = await submit().expect(403);
    expect(JSON.stringify(response.body)).toContain('OWN_RECORD');
    expect(writes()).toBe(0);
  });

  it('refuses another holder who sends the first person intent', async () => {
    await start();
    w.grants.rows.push(
      grantRow(),
      grantRow({ id: 'grant-2', principal_id: SECOND }),
    );
    await submit().expect(200);
    w.actor = SECOND;
    const response = await submit().expect(409);
    expect(JSON.stringify(response.body)).toContain('REGISTRATION_INTENT');
    expect(w.tables.tertiary_registration_aggregates).toHaveLength(1);
  });
});
