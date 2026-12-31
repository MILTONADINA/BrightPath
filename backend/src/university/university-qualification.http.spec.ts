/**
 * Feature 88 J150, J151, J155, J156: the qualification routes admit a staff
 * member on a stored approver nomination and refuse without it. Real module,
 * named-approver service and grant sources; only SupabaseGuard is replaced, to
 * say who is signed in and take that request's snapshot. Prisma is an
 * in-memory double. No user_roles row exists.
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
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { QUALIFICATION_APPROVERS } from './qualifications/qualification-contract';
import { UniversityModule } from './university.module';

type Row = Record<string, unknown>;

const TENANT = 'a0000000-0000-4000-8000-00000000000a';
const SCHOOL = 'b0000000-0000-4000-8000-00000000000b';
const SIBLING = 'c0000000-0000-4000-8000-00000000000c';
const PERSON = 'd0000000-0000-4000-8000-00000000000d';
const PROGRAMME = 'e0000000-0000-4000-8000-00000000000e';
const SIBLING_PROGRAMME = 'f0000000-0000-4000-8000-00000000000f';
const STUDENT = '10000000-0000-4000-8000-000000000001';

const operators: Record<string, (value: unknown, bound: unknown) => boolean> = {
  in: (value, bound) => (bound as unknown[]).includes(value),
  equals: (value, bound) => JSON.stringify(value) === JSON.stringify(bound),
  has: (value, bound) => (value as unknown[]).includes(bound),
  isEmpty: (value, bound) => ((value as unknown[]).length === 0) === bound,
  lte: (value, bound) => (value as Date) <= (bound as Date),
  gt: (value, bound) => value !== null && (value as Date) > (bound as Date),
  not: (value, bound) => value !== bound,
  is: (value, bound) => value !== null && matches(value as Row, bound as Row),
  hasSome: (value, bound) =>
    (bound as unknown[]).some((b) => (value as unknown[]).includes(b)),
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
    if (Object.keys(condition).some((k) => !(k in operators)))
      return value !== null && matches(value as Row, condition as Row);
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
/** A nomination as the approver routes store it: one operation, no role. */
const nomination = (
  family: keyof typeof QUALIFICATION_APPROVERS,
  over: Row = {},
) =>
  grant({
    operations: [`school.named_approver.${QUALIFICATION_APPROVERS[family]}`],
    ...over,
  });

const programmeRow = (
  id: string,
  school: string,
  name: string,
  code: string,
): Row => ({
  id,
  tenant_id: TENANT,
  is_active: true,
  name,
  code,
  academic_departments: {
    tenant_id: TENANT,
    faculties: { tenant_id: TENANT, organization_id: school },
  },
});

function world() {
  const reads = requestSnapshotReads({ tenantId: TENANT });
  const accessGrants = table([grant({ role: 'teacher' })]);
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
      findMany: jest.fn(() => Promise.resolve([])),
    },
    access_duty_conflicts: table([]),
    academic_programs: table([
      programmeRow(PROGRAMME, SCHOOL, 'Computer Science', 'BSC-CS'),
      programmeRow(SIBLING_PROGRAMME, SIBLING, 'Nursing', 'BSC-NUR'),
    ]),
    staff: table([]),
    university_qualification_policy_drafts: table([]),
    university_qualification_facts: table([]),
    university_qualification_policies: table([]),
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    // No duty-conflict rule is published; every other raw read is the clock.
    $queryRaw: jest.fn((sql: unknown) =>
      Promise.resolve(
        JSON.stringify(sql).includes('access_duty_')
          ? []
          : ([{ epoch_ms: Date.now(), isolation: 'read committed' }] as Row[]),
      ),
    ),
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    (run: (tx: unknown) => Promise<unknown>) => run(prisma),
  );
  return { prisma, accessGrants, revocations, userRoles };
}

let app: INestApplication;
let w: ReturnType<typeof world>;
let actingFor: { actorSub?: string } = {};

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
beforeEach(async () => {
  actingFor = {};
  w = world();
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule, UniversityModule],
  })
    .useMocker((token) => (token === AuditService ? {} : undefined))
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: async (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{ user: object }>();
        req.user = {
          sub: PERSON,
          tenant_id: TENANT,
          sessionId: 'session-1',
          ...actingFor,
        };
        w.prisma.profiles.findUnique.mockResolvedValue({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'active',
          updated_at: new Date(),
          must_change_password: false,
        });
        await requestAuthorizationSnapshot(w.prisma as never, req, {
          subjectId: PERSON,
          sessionId: 'session-1',
        });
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
});
afterEach(() => app.close());

const ROOT = '/university/governance/qualifications';

describe.each(
  Object.keys(QUALIFICATION_APPROVERS) as Array<
    keyof typeof QUALIFICATION_APPROVERS
  >,
)('%s records', (family) => {
  const get = () =>
    request(app.getHttpServer()).get(
      `${ROOT}/${family}/facts?programme_id=${PROGRAMME}`,
    );

  it('admits the named person who has no user_roles row', async () => {
    w.accessGrants.rows.push(nomination(family));
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.body.pagination).toBe('LIVE_KEYSET');
    expect(w.userRoles.rows).toHaveLength(0);
  });

  it('refuses a staff member with no nomination', async () => {
    await get().expect(403);
  });

  it('refuses after the nomination is revoked', async () => {
    const row = nomination(family);
    w.accessGrants.rows.push(row);
    w.revocations.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: row.id,
    });
    await get().expect(403);
  });

  it('refuses a nomination held at a sibling school only', async () => {
    w.accessGrants.rows.push(nomination(family, { organization_id: SIBLING }));
    await get().expect(403);
  });
});

describe('the programme picker', () => {
  const get = () => request(app.getHttpServer()).get(`${ROOT}/programmes`);

  it('admits a nomination in any one of the four families', async () => {
    w.accessGrants.rows.push(nomination('prerequisite_waiver'));
    const response = await get().expect(200);
    expect(response.body.data).toEqual([
      { id: PROGRAMME, label: 'Computer Science (BSC-CS)' },
    ]);
  });

  it('refuses a person with no nomination', async () => {
    await get().expect(403);
  });
});

/** A programme belongs to the school of its department's faculty. */
describe('a programme of a sibling school', () => {
  const post = (path: string, body: Row) =>
    request(app.getHttpServer()).post(`${ROOT}/${path}`).send(body);
  const base = { intent_id: 'intent-1', reason: 'r', evidence: ['ref'] };
  const PASSED = '2020-01-01T00:00:00Z';

  // A window already closed stops an own-school draft just after the
  // programme check, so the two answers differ only by the programme.
  const draft = (programme_id: string) =>
    post('achievement/drafts', {
      ...base,
      programme_id,
      codes: ['MATH-101'],
      effective_from: PASSED,
      effective_to: PASSED,
    });
  const record = (programme_id: string) =>
    post('lecturer_qualification/facts', {
      ...base,
      programme_id,
      subject_id: STUDENT,
      criterion: 'qualified',
      state: 'accepted',
      effective_to: '2099-01-01T00:00:00Z',
    });

  it('is not listed by the programme picker', async () => {
    w.accessGrants.rows.push(nomination('achievement'));
    const response = await request(app.getHttpServer())
      .get(`${ROOT}/programmes`)
      .expect(200);
    expect(response.body.data).toEqual([
      { id: PROGRAMME, label: 'Computer Science (BSC-CS)' },
    ]);
  });

  it('stays closed to a support session that holds the nomination', async () => {
    w.accessGrants.rows.push(nomination('achievement'));
    actingFor = { actorSub: '20000000-0000-4000-8000-000000000002' };
    await request(app.getHttpServer()).get(`${ROOT}/programmes`).expect(403);
    await draft(PROGRAMME).expect(403);
  });

  it('cannot be cited by a policy draft', async () => {
    w.accessGrants.rows.push(nomination('achievement'));
    const own = await draft(PROGRAMME).expect(422);
    expect(own.body.code).toBe('QUALIFICATION_WINDOW_INVALID');
    const sibling = await draft(SIBLING_PROGRAMME).expect(404);
    expect(sibling.body.code).toBe('QUALIFICATION_PROGRAMME_NOT_FOUND');
  });

  it('cannot be cited by a record', async () => {
    w.accessGrants.rows.push(nomination('lecturer_qualification'));
    const own = await record(PROGRAMME).expect(422);
    expect(own.body.code).toBe('QUALIFICATION_SUBJECT_NOT_AVAILABLE');
    const sibling = await record(SIBLING_PROGRAMME).expect(404);
    expect(sibling.body.code).toBe('QUALIFICATION_PROGRAMME_NOT_FOUND');
  });
});

describe('request validation', () => {
  it('refuses a caller-chosen school', async () => {
    await request(app.getHttpServer())
      .get(
        `${ROOT}/achievement/facts?programme_id=${PROGRAMME}&organization_id=${SIBLING}`,
      )
      .expect(400);
  });
});
