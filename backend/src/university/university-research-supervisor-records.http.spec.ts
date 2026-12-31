/**
 * Feature 77 FR-033 / FR-034 (AS-RQ1..3, AS-CD1..2): the supervisor
 * qualification and conflict routes, over the real module and the real
 * RolesGuard with a holder of stored grants only. SupabaseGuard is replaced to
 * say who is signed in. Prisma is an in-memory double.
 *
 * The two capability ids are NOT in the closed catalogue yet, so this file
 * lists them for the admitting cases only (`listing.on`); with it off the real
 * catalogue answers and every route refuses.
 */
import {
  Logger,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import type { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import { supervisionVerdict } from './research-supervisor-facts.helper';
import { UniversityModule } from './university.module';

const listing = { on: true };
jest.mock('../auth/role-grants/school-capability.catalogue', () => {
  const actual = jest.requireActual<
    typeof import('../auth/role-grants/school-capability.catalogue')
  >('../auth/role-grants/school-capability.catalogue');
  const added: Record<string, { spec: string; mfa: 'NONE' }> = {
    'university.research.supervisor_qualification.manage': {
      spec: '77:FR-033',
      mfa: 'NONE',
    },
    'university.research.supervisor_conflict.record': {
      spec: '77:FR-034',
      mfa: 'NONE',
    },
  };
  return {
    ...actual,
    get SCHOOL_CAPABILITIES() {
      return listing.on
        ? { ...actual.SCHOOL_CAPABILITIES, ...added }
        : actual.SCHOOL_CAPABILITIES;
    },
    isSchoolCapability: (id: string) =>
      (listing.on && id in added) || actual.isSchoolCapability(id),
  };
});

type Row = Record<string, unknown>;

const TENANT = 'a0000000-0000-4000-8000-00000000000a';
const SCHOOL = 'b0000000-0000-4000-8000-00000000000b';
const SIBLING = 'c0000000-0000-4000-8000-00000000000c';
const PERSON = 'd0000000-0000-4000-8000-00000000000d';
const STAFF = 'e0000000-0000-4000-8000-00000000000e';
const OWN_STAFF = 'e1000000-0000-4000-8000-00000000000e';
const SIBLING_STAFF = 'e2000000-0000-4000-8000-00000000000e';
const STUDENT = 'f0000000-0000-4000-8000-00000000000f';
const SIBLING_STUDENT = 'f1000000-0000-4000-8000-00000000000f';

const MANAGE = 'university.research.supervisor_qualification.manage';
const DECLARE = 'university.research.supervisor_conflict.record';

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (condition instanceof Date)
      return value instanceof Date && value.getTime() === condition.getTime();
    if (condition === null || typeof condition !== 'object')
      return value === condition;
    return Object.entries(condition).every(([operator, bound]) => {
      if (operator === 'is')
        return value !== null && matches(value as Row, bound as Row);
      if (operator === 'in') return (bound as unknown[]).includes(value);
      if (operator === 'has') return (value as unknown[]).includes(bound);
      if (operator === 'isEmpty')
        return ((value as unknown[]).length === 0) === bound;
      if (operator === 'lte') return (value as Date) <= (bound as Date);
      if (operator === 'gt')
        return value !== null && (value as Date) > (bound as Date);
      throw new Error(`unmodelled operator ${operator}`);
    });
  });
}

let seq = 0;
const nextId = () =>
  `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

function table(rows: Row[] = []) {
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
    count: jest.fn((query?: { where?: Row }) =>
      Promise.resolve(found(query).length),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { id: nextId(), created_at: new Date(), ...data };
      rows.push(row);
      return Promise.resolve(row);
    }),
    update: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const row = rows.find((each) => matches(each, where)) as Row;
      Object.assign(row, data);
      return Promise.resolve(row);
    }),
  };
}

const schoolRow = (id: string): Row => ({
  id,
  tenant_id: TENANT,
  type: 'school',
  is_active: true,
  archived_at: null,
  parent_organization_id: null,
  schools: { tenant_id: TENANT, is_active: true },
});

const grant = (over: Row): Row => ({
  id: nextId(),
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

const member = (id: string, school: string, userId: string): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: school,
  user_id: userId,
});

function world() {
  const reads = requestSnapshotReads({ tenantId: TENANT });
  const prisma = {
    ...reads,
    user_roles: table(),
    access_grants: table([grant({ role: 'teacher' })]),
    access_grant_revocations: table(),
    organizations: table([schoolRow(SCHOOL), schoolRow(SIBLING)]),
    profiles: {
      ...reads.profiles,
      findFirst: jest.fn(() =>
        Promise.resolve({ status: 'active', archived_at: null }),
      ),
    },
    staff: table([
      member(STAFF, SCHOOL, nextId()),
      member(OWN_STAFF, SCHOOL, PERSON),
      member(SIBLING_STAFF, SIBLING, nextId()),
    ]),
    students: table([
      { id: STUDENT, tenant_id: TENANT, organization_id: SCHOOL },
      { id: SIBLING_STUDENT, tenant_id: TENANT, organization_id: SIBLING },
    ]),
    staff_research_qualifications: table(),
    supervisor_conflict_declarations: table(),
    supervision_rules: table(),
    supervisor_assignments: table(),
    research_proposal_versions: table(),
    audit_logs: table(),
    audit_facts: table(),
    $queryRaw: jest.fn(() => Promise.resolve([])),
    $executeRaw: jest.fn(() => Promise.resolve(0)),
    $transaction: jest.fn(),
  };
  // The audit chain head: its filter is the writer's own, not under test.
  prisma.audit_facts.findFirst = jest.fn(() =>
    Promise.resolve(prisma.audit_facts.rows.at(-1) ?? null),
  );
  prisma.$transaction.mockImplementation((run: (tx: object) => unknown) =>
    run(prisma),
  );
  prisma.supervision_rules.rows.push({
    tenant_id: TENANT,
    organization_id: SCHOOL,
    programme_id: 'programme-1',
    version: 1,
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: null,
    qualifications: ['PHD'],
    capacity: 3,
    requires_proposal_review: false,
    co_supervisor_allowed: false,
  });
  return prisma;
}

let app: INestApplication;
let db: ReturnType<typeof world>;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
afterEach(() => app.close());

async function start(capabilities: string[], session: object = {}) {
  db = world();
  for (const capability of capabilities)
    db.access_grants.rows.push(grant({ operations: [capability] }));
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule, UniversityModule],
  })
    .useMocker((token) => (token === AuditService ? {} : undefined))
    .overrideProvider(PrismaService)
    .useValue(db)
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
  app.useGlobalInterceptors(new ResponseInterceptor());
  await app.init();
}

beforeEach(() => {
  listing.on = true;
});

const http = () => request(app.getHttpServer());
const qualifications = (staff = STAFF) =>
  `/university/research/staff/${staff}/qualifications`;
const conflicts = (staff = STAFF) =>
  `/university/research/staff/${staff}/conflicts`;
const PHD = { code: 'PHD', valid_from: '2026-01-01T00:00:00.000Z' };

const assignment: AssignSupervisorDto = {
  intent_id: '33333333-3333-4333-8333-333333333333',
  supervisor_id: STAFF,
  role: 'supervisor',
  proposal_version: 1,
  reason: 'assignment under test',
};

const verdict = () =>
  supervisionVerdict(
    app.get<Prisma.TransactionClient>(PrismaService),
    TENANT,
    {
      id: 'project-1',
      tenantId: TENANT,
      organizationId: SCHOOL,
      studentId: STUDENT,
      supervisorId: STAFF,
      proposalVersion: 1,
      programId: 'programme-1',
    },
    assignment,
    Date.now(),
  );

describe('supervisor qualifications (FR-033)', () => {
  it('AS-RQ1 records, lists and makes the FR-018 verdict eligible', async () => {
    await start([MANAGE]);
    await expect(verdict()).resolves.toMatchObject({
      ok: false,
      code: 'SUPERVISOR_NOT_ELIGIBLE',
    });
    const created = await http().post(qualifications()).send(PHD).expect(201);
    expect(created.body.data).toMatchObject({
      code: 'PHD',
      staff_id: STAFF,
      organization_id: SCHOOL,
      valid_to: null,
    });
    const listed = await http().get(qualifications()).expect(200);
    expect(listed.body.data.data).toHaveLength(1);
    await expect(verdict()).resolves.toMatchObject({ ok: true });
    expect(db.audit_logs.rows).toHaveLength(1);
    expect(db.user_roles.rows).toHaveLength(0);
  });

  it('returns the stored row when the same record is repeated', async () => {
    await start([MANAGE]);
    const first = await http().post(qualifications()).send(PHD).expect(201);
    const again = await http().post(qualifications()).send(PHD).expect(201);
    expect(again.body.data.id).toBe(first.body.data.id);
    expect(db.staff_research_qualifications.rows).toHaveLength(1);
    expect(db.audit_logs.rows).toHaveLength(1);
  });

  it('AS-RQ2 ends once, and the verdict then refuses', async () => {
    await start([MANAGE]);
    const created = await http().post(qualifications()).send(PHD).expect(201);
    const url = `${qualifications()}/${created.body.data.id}/end`;
    const ended = await http().post(url).expect(200);
    const again = await http().post(url).expect(200);
    expect(ended.body.data.valid_to).not.toBeNull();
    expect(again.body.data.valid_to).toBe(ended.body.data.valid_to);
    expect(db.audit_logs.rows).toHaveLength(2);
    await expect(verdict()).resolves.toMatchObject({
      ok: false,
      code: 'SUPERVISOR_NOT_ELIGIBLE',
    });
  });

  it('refuses a future start and a window that ends before it starts', async () => {
    await start([MANAGE]);
    await http()
      .post(qualifications())
      .send({ code: 'PHD', valid_from: '2999-01-01T00:00:00.000Z' })
      .expect(400);
    await http()
      .post(qualifications())
      .send({ ...PHD, valid_to: '2025-01-01T00:00:00.000Z' })
      .expect(400);
    expect(db.staff_research_qualifications.rows).toHaveLength(0);
  });

  it('refuses a date it cannot read, as bad input', async () => {
    await start([MANAGE]);
    await http()
      .post(qualifications())
      .send({ code: 'PHD', valid_from: '2026-W01-1' })
      .expect(400);
    await http()
      .post(qualifications())
      .send({ ...PHD, valid_to: '2027-W01-1' })
      .expect(400);
    expect(db.staff_research_qualifications.rows).toHaveLength(0);
  });

  it('answers a removed staff record like an unknown one', async () => {
    await start([MANAGE]);
    db.staff.rows.find((row) => row.id === STAFF)!.deleted_at = new Date();
    await http().post(qualifications()).send(PHD).expect(404);
    await http().get(qualifications()).expect(404);
    expect(db.staff_research_qualifications.rows).toHaveLength(0);
  });

  it('refuses a 101st row for one staff record', async () => {
    await start([MANAGE]);
    for (let i = 0; i < 100; i += 1)
      db.staff_research_qualifications.rows.push({
        id: nextId(),
        tenant_id: TENANT,
        organization_id: SCHOOL,
        staff_id: STAFF,
        code: `C${i}`,
        valid_from: new Date(PHD.valid_from),
        valid_to: null,
        created_at: new Date(),
      });
    await http().post(qualifications()).send(PHD).expect(409);
    expect(db.staff_research_qualifications.rows).toHaveLength(100);
  });

  it('AS-RQ3 refuses a self-record, a sibling school and an unknown row', async () => {
    await start([MANAGE]);
    await http().post(qualifications(OWN_STAFF)).send(PHD).expect(409);
    await http().post(qualifications(SIBLING_STAFF)).send(PHD).expect(404);
    await http().get(qualifications(SIBLING_STAFF)).expect(404);
    await http().post(`${qualifications()}/${nextId()}/end`).expect(404);
    expect(db.staff_research_qualifications.rows).toHaveLength(0);
    expect(db.audit_logs.rows).toHaveLength(0);
  });

  it('AS-RQ3 refuses without the grant and while impersonating', async () => {
    await start([DECLARE]);
    await http().post(qualifications()).send(PHD).expect(403);
    await app.close();
    await start([MANAGE], { actorSub: STAFF });
    await http().post(qualifications()).send(PHD).expect(403);
    expect(db.staff_research_qualifications.rows).toHaveLength(0);
  });

  it('AS-RQ3 admits nobody while the catalogue does not list it', async () => {
    listing.on = false;
    await start([MANAGE]);
    await http().post(qualifications()).send(PHD).expect(403);
    await http().get(qualifications()).expect(403);
    expect(db.staff_research_qualifications.rows).toHaveLength(0);
  });
});

describe('supervisor conflict declarations (FR-034)', () => {
  it('AS-CD1 records once and the FR-018 verdict then refuses the pair', async () => {
    await start([MANAGE, DECLARE]);
    await http().post(qualifications()).send(PHD).expect(201);
    await expect(verdict()).resolves.toMatchObject({ ok: true });
    const first = await http()
      .post(conflicts())
      .send({ person_id: STUDENT })
      .expect(201);
    const again = await http()
      .post(conflicts())
      .send({ person_id: STUDENT })
      .expect(201);
    expect(again.body.data.id).toBe(first.body.data.id);
    const listed = await http().get(conflicts()).expect(200);
    expect(listed.body.data.data).toEqual([
      expect.objectContaining({ person_id: STUDENT, staff_id: STAFF }),
    ]);
    expect(db.audit_logs.rows).toHaveLength(2);
    await expect(verdict()).resolves.toMatchObject({
      ok: false,
      code: 'CONFLICT_OF_INTEREST',
    });
  });

  it('accepts another staff member of the school as the person', async () => {
    await start([DECLARE]);
    await http().post(conflicts()).send({ person_id: OWN_STAFF }).expect(201);
  });

  it('AS-CD2 refuses a sibling or unknown person, self and sibling staff', async () => {
    await start([DECLARE]);
    for (const person_id of [SIBLING_STUDENT, SIBLING_STAFF, nextId()])
      await http().post(conflicts()).send({ person_id }).expect(404);
    await http().post(conflicts()).send({ person_id: STAFF }).expect(400);
    await http()
      .post(conflicts(SIBLING_STAFF))
      .send({ person_id: STUDENT })
      .expect(404);
    expect(db.supervisor_conflict_declarations.rows).toHaveLength(0);
  });

  it('refuses the staff record itself in any letter case', async () => {
    await start([DECLARE]);
    await http()
      .post(conflicts())
      .send({ person_id: STAFF.toUpperCase() })
      .expect(400);
  });

  it('refuses a removed learner or staff member as the person', async () => {
    await start([DECLARE]);
    db.students.rows.find((row) => row.id === STUDENT)!.deleted_at = new Date();
    db.staff.rows.find((row) => row.id === OWN_STAFF)!.deleted_at = new Date();
    for (const person_id of [STUDENT, OWN_STAFF])
      await http().post(conflicts()).send({ person_id }).expect(404);
    expect(db.supervisor_conflict_declarations.rows).toHaveLength(0);
  });

  it('refuses a 101st declaration for one staff record', async () => {
    await start([DECLARE]);
    for (let i = 0; i < 100; i += 1)
      db.supervisor_conflict_declarations.rows.push({
        id: nextId(),
        tenant_id: TENANT,
        organization_id: SCHOOL,
        staff_id: STAFF,
        person_id: nextId(),
        created_at: new Date(),
      });
    await http().post(conflicts()).send({ person_id: STUDENT }).expect(409);
  });

  it('AS-CD2 refuses without the grant and while unlisted', async () => {
    await start([MANAGE]);
    await http().post(conflicts()).send({ person_id: STUDENT }).expect(403);
    await app.close();
    listing.on = false;
    await start([DECLARE]);
    await http().post(conflicts()).send({ person_id: STUDENT }).expect(403);
    expect(db.supervisor_conflict_declarations.rows).toHaveLength(0);
  });
});

describe('a release-restricted runtime', () => {
  const marker = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = marker;
  });

  it.each([
    ['post', qualifications()],
    ['get', qualifications()],
    ['post', `${qualifications()}/${STAFF}/end`],
    ['post', conflicts()],
    ['get', conflicts()],
  ] as const)('refuses %s %s', async (method, path) => {
    await start([MANAGE, DECLARE]);
    process.env.NODE_ENV = 'production';
    const response = await http()[method](path).expect(404);
    expect(JSON.stringify(response.body)).toContain(
      'RELEASE.OPERATION.DISABLED',
    );
  });
});
