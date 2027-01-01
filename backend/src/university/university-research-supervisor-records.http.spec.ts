import { rememberSchoolGrants } from '../auth/leaf-school-resolution.helper';
import { academicProgramme } from './academic-programme.spec-helper';
/**
 * Feature 77 FR-033 / FR-034 (AS-RQ1..3, AS-CD1..2): the supervisor
 * qualification and conflict routes, over the real module and the real
 * RolesGuard with a holder of stored grants only. SupabaseGuard is replaced to
 * say who is signed in. Prisma is an in-memory double.
 */
import {
  Logger,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { policySnapshotFor } from '../learner-membership/testing/progression-policy-world';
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
// FR-038: the writing transaction's factor read; the step-up cases here drive
// the guard's proof, and the staff-lock race below stays the first raw query.
jest.mock('../auth/mfa-session-proof.helper', () => ({
  loadSessionAssurance: jest.fn(() => Promise.resolve({ elevation: {} })),
}));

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

const MANAGE = 'university.research_supervisor.record';
const DECLARE = 'university.research_supervisor.record';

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
      if (operator === 'not') return value !== null && value !== bound;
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
  staff_number: id,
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
      findMany: async () => [],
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
      {
        id: STUDENT,
        first_name: 'Ayo',
        last_name: 'K',
        admission_number: '1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
      },
      { id: SIBLING_STUDENT, tenant_id: TENANT, organization_id: SIBLING },
    ]),
    research_qualification_drafts: table(),
    session_reauth_proofs: table(),
    research_governance_decisions: table(),
    research_capability_grants: table(),
    research_projects: table([
      {
        id: PROJECT,
        tenant_id: TENANT,
        title: 'Soil study',
        academic_program_id: 'programme-1',
        proposal_version: 1,
        academic_programs: academicProgramme('programme-1', TENANT, SCHOOL),
        student_program_enrollments: {
          tenant_id: TENANT,
          student_id: STUDENT,
          program_id: 'different-legacy-programme',
          programs: { tenant_id: TENANT, organization_id: SCHOOL },
        },
      },
    ]),
    staff_research_qualifications: table(),
    supervisor_conflict_declarations: table(),
    supervision_rules: table(),
    research_policy_events: table(),
    examiner_appointments: table(),
    research_review_receipts: table(),
    examiner_rules: table(),
    decision_vocabularies: table(),
    research_examination_decisions: table(),
    research_defence_records: table(),
    supervisor_assignments: table(),
    research_proposal_versions: table(),
    audit_logs: table(),
    audit_facts: table(),
    $queryRaw: jest.fn(async (parts: TemplateStringsArray): Promise<Row[]> => {
      const sql = parts.join('?');
      if (!sql.includes('FOR UPDATE OF s,r,e,p,a,d,f')) return [];
      const row = db.research_projects.rows[0];
      const enrolment = row.student_program_enrollments as Row;
      if ((enrolment.programs as Row).organization_id !== SCHOOL) return [];
      return [
        {
          proposal_version: row.proposal_version,
          academic_program_id: row.academic_program_id,
          student_id: enrolment.student_id,
        },
      ];
    }),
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
    id: 'rule-1',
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
  prisma.research_policy_events.rows.push({
    ...prisma.supervision_rules.rows[0],
    family: 'supervision_rules',
    transition: 'publish',
    revision: 1,
  });
  return prisma;
}

const PROJECT = '90000000-0000-4000-8000-000000000001';
const REVIEWER = '90000000-0000-4000-8000-000000000002';
let actor = PERSON;
function holder(id: string, fresh = true) {
  actor = id;
  for (const row of [...db.access_grants.rows]) row.principal_id = id;
  db.session_reauth_proofs.rows.length = 0;
  if (fresh)
    db.session_reauth_proofs.rows.push({
      tenant_id: TENANT,
      user_id: id,
      session_id: 'session-1',
      authenticated_at: new Date(),
      method: 'totp',
    });
}
async function approve() {
  const draft = db.research_qualification_drafts.rows[0];
  await expect(verdict()).resolves.toMatchObject({ ok: false });
  holder(REVIEWER);
  await http()
    .post(`${qualifications()}/${draft.id}/approve`)
    .send({})
    .expect(201);
}
let app: INestApplication;
let db: ReturnType<typeof world>;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
afterEach(() => app.close());

async function start(
  capabilities: string[],
  session: object = {},
  elevated = true,
) {
  actor = PERSON;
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
          sub: actor,
          tenant_id: TENANT,
          sessionId: 'session-1',
          ...session,
        };
        const snapshot = policySnapshotFor({
          id: actor,
          tenantId: TENANT,
          schoolId: SCHOOL,
        });
        const proven = {
          ...snapshot,
          mfa: { ...snapshot.mfa, sessionProven: elevated },
        };
        if (
          db.access_grants.rows.some(
            (row) =>
              row.role === 'teacher' &&
              row.principal_id === actor &&
              row.organization_id === SCHOOL &&
              row.tenant_id === TENANT,
          )
        )
          rememberSchoolGrants(proven, {
            roles: ['teacher'],
            complete: true,
            rows: [{ role: 'teacher', organizationId: SCHOOL }],
          });
        attachSnapshot(context.switchToHttp().getRequest(), proven);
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
    await approve();
    await expect(verdict()).resolves.toMatchObject({ ok: true });
    expect(
      db.audit_logs.rows.filter(
        (r) => r.action === 'research.supervisor_qualification.recorded',
      ),
    ).toHaveLength(1);
    expect(db.user_roles.rows).toHaveLength(0);
  });

  it('returns the stored row when the same record is repeated', async () => {
    await start([MANAGE]);
    const first = await http().post(qualifications()).send(PHD).expect(201);
    const again = await http().post(qualifications()).send(PHD).expect(201);
    expect(again.body.data.id).toBe(first.body.data.id);
    expect(db.research_qualification_drafts.rows).toHaveLength(1);
    await approve();
    expect(db.staff_research_qualifications.rows).toHaveLength(1);
    expect(
      db.audit_logs.rows.filter(
        (r) => r.action === 'research.supervisor_qualification.recorded',
      ),
    ).toHaveLength(1);
  });

  it('AS-RQ2 ends once, and the verdict then refuses', async () => {
    await start([MANAGE]);
    const created = await http().post(qualifications()).send(PHD).expect(201);
    await approve();
    holder(nextId());
    const url = `${qualifications()}/${created.body.data.id}/end`;
    const ended = await http()
      .post(url)
      .send({ reason: 'Superseded' })
      .expect(200);
    const again = await http()
      .post(url)
      .send({ reason: 'Superseded' })
      .expect(200);
    expect(ended.body.data.valid_to).not.toBeNull();
    expect(again.body.data.valid_to).toBe(ended.body.data.valid_to);
    expect(db.audit_logs.rows).toHaveLength(3);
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
    holder(REVIEWER);
    await http()
      .post(`${qualifications()}/${nextId()}/end`)
      .send({ reason: 'Unknown' })
      .expect(404);
    expect(db.staff_research_qualifications.rows).toHaveLength(0);
    expect(db.audit_logs.rows).toHaveLength(0);
  });

  it('AS-RQ3 refuses without the grant and while impersonating', async () => {
    await start([]);
    await http().post(qualifications()).send(PHD).expect(403);
    await app.close();
    await start([MANAGE], { actorSub: STAFF });
    await http().post(qualifications()).send(PHD).expect(403);
    expect(db.staff_research_qualifications.rows).toHaveLength(0);
  });

  it('AS-RQ3 admits nobody while the catalogue does not list it', async () => {
    await start(['university.research.supervisor_qualification.manage']);
    await http().post(qualifications()).send(PHD).expect(403);
    await http().get(qualifications()).expect(403);
    expect(db.staff_research_qualifications.rows).toHaveLength(0);
  });
});

describe('supervisor conflict declarations (FR-034)', () => {
  it('AS-CD1 records once and the FR-018 verdict then refuses the pair', async () => {
    await start([MANAGE]);
    await http().post(qualifications()).send(PHD).expect(201);
    await approve();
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
    expect(db.audit_logs.rows).toHaveLength(3);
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
    await start([]);
    await http().post(conflicts()).send({ person_id: STUDENT }).expect(403);
    await app.close();
    await start(['university.research.supervisor_conflict.record']);
    await http().post(conflicts()).send({ person_id: STUDENT }).expect(403);
    expect(db.supervisor_conflict_declarations.rows).toHaveLength(0);
  });
});

const choices = `/university/research/supervisor-choices?organization_id=${SCHOOL}`;
it('offers held-school choices only', async () => {
  await start([MANAGE]);
  const response = await http().get(choices).expect(200);
  expect(response.body.data.staff.map((row: Row) => row.id)).toEqual([
    STAFF,
    OWN_STAFF,
  ]);
  expect(response.body.data.learners).toEqual([
    { id: STUDENT, label: 'Ayo K (1)' },
  ]);
  expect(response.body.data.codes).toEqual(['PHD']);
  db.research_policy_events.rows[0].transition = 'withdraw';
  const withdrawn = await http().get(choices).expect(200);
  expect(withdrawn.body.data.codes).toEqual([]);
  await http().get(choices.replace(SCHOOL, SIBLING)).expect(404);
});
it.each(['missing', 'support', 'foreign', 'unelevated'])(
  'denies %s on both record families and choices',
  async (mode) => {
    await start(
      mode === 'missing' ? [] : [MANAGE],
      mode === 'support' ? { actorSub: STAFF } : {},
      mode !== 'unelevated',
    );
    if (mode === 'foreign')
      for (const row of db.access_grants.rows) row.tenant_id = nextId();
    await http().get(choices).expect(403);
    await http().post(qualifications()).send(PHD).expect(403);
    await http().post(conflicts()).send({ person_id: STUDENT }).expect(403);
    const projects = '/university/research/supervisor-projects';
    const assign = `${projects}/${PROJECT}/assignments`;
    await http().get(`${projects}?organization_id=${SCHOOL}`).expect(403);
    await http().post(`${qualifications()}/${STAFF}/approve`).expect(403);
    await http().post(assign).send(assignment).expect(403);
    await http()
      .post(`${assign}/${STAFF}/end`)
      .send({ reason: 'End' })
      .expect(403);
    expect(db.supervisor_assignments.rows).toHaveLength(0);
    expect(db.audit_logs.rows).toHaveLength(0);
  },
);

it('rechecks the qualification grant after the lock before approving', async () => {
  await start([MANAGE]);
  const draft = await http().post(qualifications()).send(PHD).expect(201);
  holder(REVIEWER);
  const review = `${qualifications()}/${draft.body.data.id}/approve`;
  db.session_reauth_proofs.rows[0].authenticated_at = new Date(0);
  await http().post(review).send({}).expect(403);
  holder(REVIEWER);
  db.$transaction.mockImplementationOnce((run: (tx: object) => unknown) => {
    db.access_grants.rows.length = 0;
    return run(db);
  });
  await http().post(review).send({}).expect(403);
  expect(db.staff_research_qualifications.rows).toHaveLength(0);
});

it('AC1–3 refuses the drafter and stale proof, retries once, assigns and ends by reason', async () => {
  await start([MANAGE]);
  const draft = await http().post(qualifications()).send(PHD).expect(201);
  const review = `${qualifications()}/${draft.body.data.id}/approve`;
  holder(PERSON);
  await http().post(review).send({}).expect(403);
  holder(REVIEWER, false);
  await http().post(review).send({}).expect(403);
  expect(db.audit_logs.rows).toHaveLength(1);
  expect(db.staff_research_qualifications.rows).toHaveLength(0);
  holder(REVIEWER);
  const projects = '/university/research/supervisor-projects';
  const assign = `${projects}/${PROJECT}/assignments`;
  db.research_capability_grants.rows.push({
    id: nextId(),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    user_id: REVIEWER,
    capability: 'research.supervisor.assign',
    valid_from: new Date(0),
    valid_to: null,
    revoked_at: null,
  });
  await http().post(assign).send(assignment).expect(409);
  await http().post(review).send({}).expect(201);
  await http().post(review).send({}).expect(201);
  expect(db.staff_research_qualifications.rows).toHaveLength(1);
  const options = await http()
    .get(`${projects}?organization_id=${SCHOOL}`)
    .expect(200);
  expect(options.body.data.pagination).toBe('LIVE_KEYSET');
  expect(options.body.data.projects).toContainEqual({
    id: PROJECT,
    label: 'Soil study',
    version: 1,
  });
  await http().get(`${projects}?organization_id=${SIBLING}`).expect(404);
  holder(REVIEWER, false);
  await http().post(assign).send(assignment).expect(403);
  expect(db.supervisor_assignments.rows).toHaveLength(0);
  holder(REVIEWER);
  const created = await http().post(assign).send(assignment).expect(201);
  const replay = await http().post(assign).send(assignment).expect(201);
  expect(replay.body.data.id).toBe(created.body.data.id);
  expect(db.supervisor_assignments.rows).toHaveLength(1);
  const list = await http().get(`${assign}?supervisor_id=${STAFF}`).expect(200);
  expect(list.body.data.items[0].id).toBe(created.body.data.id);
  const end = `${assign}/${created.body.data.id}/end`;
  const reason = { reason: 'Completed' };
  await http().post(end).send(reason).expect(403);
  holder(PERSON);
  db.research_capability_grants.rows[0].user_id = PERSON;
  await http().post(end).send({ reason: ' ' }).expect(400);
  await http().post(end).send(reason).expect(200);
  await http().post(end).send(reason).expect(200);
  expect(db.supervisor_assignments.rows[0].valid_to).toBeInstanceOf(Date);
  expect(
    db.audit_logs.rows.filter((r) => r.action === 'research.supervisor.ended'),
  ).toHaveLength(1);
  await http().post(conflicts()).send({ person_id: STUDENT }).expect(201);
  await http()
    .post(assign)
    .send({ ...assignment, intent_id: nextId() })
    .expect(409);
  expect(db.supervisor_assignments.rows).toHaveLength(1);
  expect(db.user_roles.rows).toHaveLength(0);
});

describe('a release-restricted runtime', () => {
  const marker = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = marker;
  });

  it.each([
    ['get', choices],
    ['post', qualifications()],
    ['get', qualifications()],
    ['post', `${qualifications()}/${STAFF}/end`],
    ['post', conflicts()],
    ['get', conflicts()],
  ] as const)('refuses %s %s', async (method, path) => {
    await start([MANAGE]);
    process.env.NODE_ENV = 'production';
    const response = await http()[method](path).expect(404);
    expect(JSON.stringify(response.body)).toContain(
      'RELEASE.OPERATION.DISABLED',
    );
  });
});
it.each(['user_id', 'profile_id'])(
  'cannot record conflicts on own %s',
  async (field) => {
    await start([MANAGE]);
    db.staff.rows[0][field] = PERSON.toUpperCase();
    await http().post(conflicts()).send({ person_id: STUDENT }).expect(403);
    expect(db.supervisor_conflict_declarations.rows).toHaveLength(0);
  },
);

it.each(['move', 'advance', 'grant', 'linked', 'profile', 'recorder'])(
  'revalidates supervision at the staff lock: %s',
  async (change) => {
    const session = { sessionId: 'session-1' };
    await start([MANAGE], session);
    await http().post(qualifications()).send(PHD).expect(201);
    await approve();
    const url = `/university/research/supervisor-projects/${PROJECT}/assignments`;
    const grantRow = {
      id: nextId(),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: REVIEWER,
      capability: 'research.supervisor.assign',
      valid_from: new Date(0),
      valid_to: null,
      revoked_at: null,
    };
    db.research_capability_grants.rows.push(grantRow);
    const project = db.research_projects.rows[0];
    const original = project.student_program_enrollments;
    const grants = [...db.access_grants.rows];
    const race = () =>
      db.$queryRaw.mockImplementationOnce(() => {
        if (change === 'move')
          project.student_program_enrollments = {
            tenant_id: TENANT,
            programs: { tenant_id: TENANT, organization_id: SIBLING },
          };
        if (change === 'advance') project.proposal_version = 2;
        if (change === 'grant') db.access_grants.rows.length = 0;
        return Promise.resolve([]);
      });
    const status = change === 'move' ? 404 : change === 'advance' ? 409 : 403;
    if (['move', 'advance', 'grant'].includes(change)) {
      race();
      await http().post(url).send(assignment).expect(status);
      expect(db.supervisor_assignments.rows).toHaveLength(0);
      project.student_program_enrollments = original;
      project.proposal_version = 1;
      db.access_grants.rows.splice(0, db.access_grants.rows.length, ...grants);
    }
    const made = await http().post(url).send(assignment).expect(201);
    holder(change === 'recorder' ? REVIEWER : PERSON);
    grantRow.user_id = actor;
    session.sessionId = 'session-2';
    db.session_reauth_proofs.rows[0].session_id = session.sessionId;
    if (change === 'linked') db.staff.rows[0].user_id = PERSON;
    if (change === 'profile') db.staff.rows[0].profile_id = PERSON;
    race();
    await http()
      .post(`${url}/${made.body.data.id}/end`)
      .send({ reason: 'finished' })
      .expect(status);
    expect(db.supervisor_assignments.rows[0].valid_to).toBeNull();
  },
);

it('keeps an open defence and a pending viva on V1 through replacement and withdrawal with grant-only sessions', async () => {
  await start([]);
  const school = { tenant_id: TENANT, organization_id: SCHOOL };
  const project = { ...school, project_id: PROJECT };
  const programme = { ...school, programme_id: 'programme-1' };
  const appointment = nextId();
  const defence = nextId();
  db.examiner_appointments.rows.push({
    ...project,
    id: appointment,
    examiner_id: OWN_STAFF,
    rule_version: 1,
    external: false,
  });
  db.research_review_receipts.rows.push({
    ...project,
    appointment_id: appointment,
    due_at: new Date('2099-01-01'),
    receipt_received: true,
    viva_recorded: false,
  });
  db.research_defence_records.rows.push({
    ...project,
    id: defence,
    attendance: 'attended',
    vocabulary_version: 'v1',
  });
  db.research_capability_grants.rows.push({
    ...school,
    id: nextId(),
    user_id: PERSON,
    capability: 'research.examiner.appoint',
    valid_from: new Date(0),
    valid_to: null,
    revoked_at: null,
  });
  const review = async () => {
    const answer = await http()
      .get(
        `/university/research/${PROJECT}/examiners/${appointment}/review-state`,
      )
      .expect(200);
    expect(answer.body.data).toMatchObject({
      state: 'pending',
      reason: 'viva_missing',
    });
  };
  for (const version of [1, 2]) {
    const published = {
      ...programme,
      transition: 'publish',
      revision: version,
      valid_from: new Date(0),
      valid_to: null,
    };
    const rule = { ...published, id: nextId(), family: 'examiner_rules' };
    const vocab = {
      ...published,
      id: nextId(),
      family: 'decision_vocabularies',
    };
    db.research_policy_events.rows.unshift(rule, vocab);
    db.examiner_rules.rows.unshift({
      ...rule,
      version,
      viva_required: version === 1,
      external_examiner_required: false,
    });
    db.decision_vocabularies.rows.unshift({
      ...vocab,
      version: `v${version}`,
      labels: [version === 1 ? 'pass' : 'defer'],
    });
    await review();
  }
  const decision = await http()
    .post(`/university/research/${PROJECT}/decisions`)
    .send({
      intent_id: nextId(),
      defence_record_id: defence,
      label: 'pass',
      reasons: ['recorded'],
    })
    .expect(201);
  expect(decision.body.data.vocabulary_version).toBe('v1');
  db.research_policy_events.rows.unshift({
    ...programme,
    id: nextId(),
    family: 'examiner_rules',
    transition: 'withdraw',
    revision: 3,
    valid_from: new Date(0),
  });
  await review();
  expect(db.user_roles.rows).toHaveLength(0);
});
