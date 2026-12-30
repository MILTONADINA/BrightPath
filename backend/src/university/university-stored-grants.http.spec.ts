/**
 * Feature 30 FR-072c / AS-SC8, AS-SC9: the tertiary and TVET routes admit a
 * person who holds only `access_grants` rows. Real modules, real RolesGuard,
 * family admission and grant sources; only SupabaseGuard is replaced, to say
 * who is signed in. Prisma is an in-memory double.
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
import { TvetModule } from '../tvet/tvet.module';
import { UniversityStructureVersionsModule } from './university-structure-versions.module';
import { UniversityModule } from './university.module';

type Row = Record<string, unknown>;

const TENANT = 'a0000000-0000-4000-8000-00000000000a';
const SCHOOL = 'b0000000-0000-4000-8000-00000000000b';
const SIBLING = 'c0000000-0000-4000-8000-00000000000c';
const PERSON = 'd0000000-0000-4000-8000-00000000000d';
const STAFF = 'e0000000-0000-4000-8000-00000000000e';
const FACULTY = 'f0000000-0000-4000-8000-00000000000f';
const PLACEMENT = '11111111-1111-4111-8111-111111111111';

const operators: Record<string, (value: unknown, bound: unknown) => boolean> = {
  not: (value, bound) => value !== bound,
  in: (value, bound) => (bound as unknown[]).includes(value),
  has: (value, bound) => (value as unknown[]).includes(bound),
  isEmpty: (value, bound) => ((value as unknown[]).length === 0) === bound,
  lte: (value, bound) => (value as Date) <= (bound as Date),
  lt: (value, bound) => (value as number) < (bound as number),
  gt: (value, bound) => value !== null && (value as string) > (bound as string),
  is: (value, bound) => value !== null && matches(value as Row, bound as Row),
};

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (
      condition === null ||
      typeof condition !== 'object' ||
      condition instanceof Date
    )
      return value === condition;
    return Object.entries(condition).every(([operator, bound]) => {
      const holds = operators[operator];
      if (!holds) throw new Error(`unmodelled operator ${operator}`);
      return holds(value, bound);
    });
  });
}

const table = (rows: Row[]) => {
  const found = (query: { where?: Row; take?: number } = {}) =>
    rows.filter((row) => matches(row, query.where)).slice(0, query.take);
  return {
    rows,
    findMany: jest.fn((query?: { where?: Row; take?: number }) =>
      Promise.resolve(found(query)),
    ),
    findFirst: jest.fn((query?: { where?: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
    ),
  };
};

const schoolRow = (id: string): Row => ({
  id,
  tenant_id: TENANT,
  type: 'school',
  is_active: true,
  archived_at: null,
  parent_organization_id: null,
  schools: { tenant_id: TENANT, is_active: true },
});

let seq = 0;
const grant = (over: Row): Row => ({
  id: `grant-${String(++seq).padStart(4, '0')}`,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  role: null,
  operations: [],
  purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: new Date(Date.now() - 60_000),
  effective_to: null,
  ...over,
});
const staffGrant = () => grant({ role: 'teacher' });
const named = (capability: string, over: Row = {}) =>
  grant({ operations: [capability], ...over });

function world(elevated: boolean) {
  const reads = requestSnapshotReads({
    tenantId: TENANT,
    elevations: elevated
      ? [{ factor_id: 'factor-1', elevated_at: new Date(), principal_epoch: 1 }]
      : [],
    verifiedFactor: elevated,
  });
  const accessGrants = table([staffGrant()]);
  const revocations = table([]);
  const userRoles = table([]);
  const prisma = {
    ...reads,
    user_roles: userRoles,
    access_grants: accessGrants,
    access_grant_revocations: revocations,
    organizations: table([schoolRow(SCHOOL), schoolRow(SIBLING)]),
    profiles: {
      ...reads.profiles,
      findFirst: jest.fn(() =>
        Promise.resolve({ status: 'active', archived_at: null }),
      ),
    },
    faculties: table([
      { id: FACULTY, tenant_id: TENANT, organization_id: SCHOOL },
    ]),
    faculty_versions: table([]),
    academic_departments: table([]),
    tertiary_workload_rule_versions: table([
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 1,
        effective_from: new Date('2026-01-01T00:00:00Z'),
        max_courses: 4,
        max_credit_hundredths: 1200,
      },
    ]),
    // Readers take the rule only through the publication ledger.
    tertiary_policy_facts: table([
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        family: 'workload',
        programme_key: '',
        revision: 1,
        kind: 'published',
        effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_to: new Date('9999-12-31T00:00:00Z'),
      },
    ]),
    tertiary_lecturer_assignments: table([]),
    industry_attachments: table([]),
    placement_cases: table([]),
  };
  prisma.industry_attachments.findFirst = jest.fn(() =>
    Promise.resolve({
      id: PLACEMENT,
      status: 'ongoing',
      placement_version: 1,
      students: { organization_id: SCHOOL },
    } as Row),
  );
  return { prisma, accessGrants, revocations, userRoles };
}

let app: INestApplication;
let w: ReturnType<typeof world>;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
afterEach(() => app.close());

async function start(elevated = false, session: object = {}) {
  w = world(elevated);
  const moduleRef = await Test.createTestingModule({
    imports: [
      PrismaModule,
      UniversityModule,
      UniversityStructureVersionsModule,
      TvetModule,
    ],
  })
    .useMocker((token) => (token === AuditService ? {} : undefined))
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: PERSON,
          tenant_id: TENANT,
          sessionId: 'session-1',
          ...session,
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

const revokeAll = (capability: string) => {
  for (const row of w.accessGrants.rows) {
    if ((row.operations as string[]).includes(capability))
      w.revocations.rows.push({ tenant_id: TENANT, grant_id: row.id });
  }
};

const ROUTES = [
  {
    name: 'lecturer workload read',
    capability: 'TERTIARY_WORKLOAD_VIEW',
    elevated: false,
    url: (school: string) =>
      `/tertiary/lecturer-workload?organization_id=${school}&staff_id=${STAFF}`,
  },
  {
    name: 'faculty version history (second factor)',
    capability: 'tertiary.structure.faculty_version.read',
    elevated: true,
    url: () => `/university/faculties/${FACULTY}/versions`,
  },
  {
    name: 'placement case list',
    capability: 'placement.case.read',
    elevated: false,
    url: () => `/tvet/attachments/${PLACEMENT}/cases`,
  },
];

describe.each(ROUTES)('$name', ({ capability, elevated, url }) => {
  const get = (school: string = SCHOOL) =>
    request(app.getHttpServer()).get(url(school));

  it('admits a holder of the named grant who has no user_roles row', async () => {
    await start(elevated);
    w.accessGrants.rows.push(named(capability));
    await get().expect(200);
    expect(w.userRoles.rows).toHaveLength(0);
  });

  it('refuses a staff member with no named grant', async () => {
    await start(elevated);
    await get().expect(403);
  });

  it('refuses after the grant is revoked', async () => {
    await start(elevated);
    w.accessGrants.rows.push(named(capability));
    revokeAll(capability);
    await get().expect(403);
  });

  it('refuses a holder of the grant at a sibling school only', async () => {
    await start(elevated);
    w.accessGrants.rows.push(
      grant({ role: 'teacher', organization_id: SIBLING }),
      named(capability, { organization_id: SIBLING }),
    );
    const response = await get();
    expect([403, 404]).toContain(response.status);
  });
});

describe('second factor', () => {
  it('asks for step-up when the session is not elevated', async () => {
    await start(false);
    w.accessGrants.rows.push(named('tertiary.structure.faculty_version.read'));
    const response = await request(app.getHttpServer())
      .get(`/university/faculties/${FACULTY}/versions`)
      .expect(403);
    expect(JSON.stringify(response.body)).toContain('STEP_UP');
  });
});

const VERSION = '22222222-2222-4222-8222-222222222222';
const STRUCTURE_ROUTES: Array<[string, 'get' | 'post', string, string]> = [
  [
    'faculty_version.create',
    'post',
    `/university/faculties/${FACULTY}/versions`,
    'tertiary.structure.faculty_version.create',
  ],
  [
    'faculty_version.publish',
    'post',
    `/university/faculties/${FACULTY}/versions/${VERSION}/publish`,
    'tertiary.structure.faculty_version.publish',
  ],
  [
    'department_version.create',
    'post',
    `/university/departments/${VERSION}/versions`,
    'tertiary.structure.department_version.create',
  ],
  [
    'department_version.publish',
    'post',
    `/university/departments/${VERSION}/versions/${VERSION}/publish`,
    'tertiary.structure.department_version.publish',
  ],
  [
    'department_version.read',
    'get',
    `/university/departments/${VERSION}/versions`,
    'tertiary.structure.department_version.read',
  ],
  [
    'appointment.record',
    'post',
    '/university/appointments',
    'tertiary.office.appointment.record',
  ],
  [
    'appointment.end',
    'post',
    `/university/appointments/${VERSION}/end`,
    'tertiary.office.appointment.end',
  ],
  [
    'appointment.read',
    'get',
    '/university/appointments',
    'tertiary.office.appointment.read',
  ],
];

describe.each(STRUCTURE_ROUTES)('door of %s', (_name, method, path, id) => {
  const send = () => {
    const call = request(app.getHttpServer())[method](path);
    return method === 'post'
      ? call.set('Idempotency-Key', 'door-check-01').send({})
      : call;
  };

  it('is shut without the named grant and open with it', async () => {
    await start(true);
    await send().expect(403);
    w.accessGrants.rows.push(named(id));
    // Past the door the empty body is judged (400) or no record is found.
    const response = await send();
    expect(response.status).not.toBe(403);
    expect([200, 400, 404]).toContain(response.status);
  });
});

describe('the other checks of the role door', () => {
  it('refuses an impersonated request although the subject holds the grant', async () => {
    await start(false, { actorSub: STAFF });
    w.accessGrants.rows.push(named('TERTIARY_WORKLOAD_VIEW'));
    await request(app.getHttpServer()).get(ROUTES[0].url(SCHOOL)).expect(403);
  });
});

describe('a release-restricted runtime (feature 61 FR-009)', () => {
  const marker = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = marker;
  });

  it.each([
    `/university/faculties/${FACULTY}/versions`,
    '/university/appointments',
  ])('refuses %s before any grant is read', async (path) => {
    await start(true);
    w.accessGrants.rows.push(
      named('tertiary.structure.faculty_version.read'),
      named('tertiary.office.appointment.read'),
    );
    process.env.NODE_ENV = 'production';
    const response = await request(app.getHttpServer()).get(path).expect(404);
    expect(JSON.stringify(response.body)).toContain(
      'RELEASE.OPERATION.DISABLED',
    );
  });
});
