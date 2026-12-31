import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';

/**
 * Feature 01 FR-004 ("The platform MUST save one authorized learner assessment
 * grade draft with exact base and provenance") and Write scope ("a role label
 * or rank (`teacher`, `hod`, `exam_officer`, `principal`) grants none"): a
 * grade create, update or delete arriving through POST /sync/intents or
 * /sync/intents/batch is admitted by exactly the direct routes' helpers
 * (sync-grade-authority.helper): BP-GRADE-DRAFT-001 in the school of the
 * assessment's subject department, the teaching-assignment narrowing, the
 * PATCH narrowing on update, and DELETE refused for everyone. Before this, the
 * sync path needed no grant and `admin`, `school_admin`, `principal`, `owner`
 * and `exam_officer` labels returned before any school or assignment check.
 *
 * The fake database applies every where-predicate it is given, so a dropped
 * tenant, school, grant-status or assignment predicate changes the outcome.
 */
type Row = Record<string, unknown>;

function matches(row: unknown, where: Row): boolean {
  if (!row || typeof row !== 'object') return false;
  const r = row as Row;
  return Object.entries(where).every(([key, want]) => {
    if (key === 'AND') return (want as Row[]).every((w) => matches(r, w));
    if (key === 'NOT') return !matches(r, want as Row);
    if (key === 'OR') return (want as Row[]).some((w) => matches(r, w));
    const have = r[key];
    if (want === null) return have === null || have === undefined;
    if (typeof want !== 'object' || want instanceof Date) return have === want;
    const ops = want as Row;
    if ('is' in ops) return matches(have, ops.is as Row);
    const time = (v: unknown) => (v instanceof Date ? v.getTime() : v);
    const known = ['in', 'lte', 'gte', 'gt', 'not'];
    if (!Object.keys(ops).some((k) => known.includes(k)))
      return matches(have, ops);
    if ('in' in ops && !(ops.in as unknown[]).includes(have)) return false;
    if ('not' in ops) {
      const not = ops.not;
      if (not === null) return have !== null && have !== undefined;
      if (have === not) return false;
    }
    if (have === null || have === undefined)
      return !('lte' in ops || 'gte' in ops || 'gt' in ops);
    const h = time(have) as number;
    if ('lte' in ops && !(h <= (time(ops.lte) as number))) return false;
    if ('gte' in ops && !(h >= (time(ops.gte) as number))) return false;
    if ('gt' in ops && !(h > (time(ops.gt) as number))) return false;
    return true;
  });
}

function model(rows: Row[]) {
  const pick = (args: { where?: Row; take?: number } = {}) =>
    rows
      .filter((r) => matches(r, args.where ?? {}))
      .slice(0, args.take ?? rows.length);
  return {
    rows,
    findMany: jest.fn((args?: { where?: Row; take?: number }) =>
      Promise.resolve(pick(args)),
    ),
    findFirst: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(pick({ ...args, take: 1 })[0] ?? null),
    ),
    findUnique: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(pick({ ...args, take: 1 })[0] ?? null),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { ...data, updated_at: new Date() };
      rows.push(row);
      return Promise.resolve(row);
    }),
    update: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const row = pick({ where, take: 1 })[0];
      Object.assign(row, data, { updated_at: new Date() });
      return Promise.resolve(row);
    }),
  };
}

const T = 'tenant-A';
const T2 = 'tenant-B';
const past = new Date(Date.now() - 10 * 86_400_000);
const BASE = new Date(Date.now() - 86_400_000);

const ID = {
  asA: 'a0000000-0000-4000-8000-00000000000a',
  asB: 'a0000000-0000-4000-8000-00000000000b',
  asT: 'a0000000-0000-4000-8000-00000000000f',
  subA: 'b0000000-0000-4000-8000-00000000000a',
  subB: 'b0000000-0000-4000-8000-00000000000b',
  secA1: 'c0000000-0000-4000-8000-0000000000a1',
  secA2: 'c0000000-0000-4000-8000-0000000000a2',
  secB1: 'c0000000-0000-4000-8000-0000000000b1',
  term: 'd0000000-0000-4000-8000-000000000001',
  stu1: 'e0000000-0000-4000-8000-000000000001',
  stu2: 'e0000000-0000-4000-8000-000000000002',
  stuB: 'e0000000-0000-4000-8000-00000000000b',
  existing: 'f0000000-0000-4000-8000-000000000001',
  fresh: 'f0000000-0000-4000-8000-000000000002',
  freshB: 'f0000000-0000-4000-8000-00000000000b',
  freshT: 'f0000000-0000-4000-8000-00000000000f',
};

/** The legitimate teacher: grant in school A, teaches section A1 subject A. */
const TEACHER = 'u-teacher';
/** Holds the grant in school A but teaches section A2 only. */
const OTHER_CLASS = 'u-other-class';
/** Privileged role rows in school A, teaches A1, holds no grant. */
const LABEL = 'u-label';
/** Teacher role row in school A, teaches A1, holds no grant. */
const NO_GRANT = 'u-no-grant';
/** Teaches A1 but holds the grant in sibling school B only. */
const SIBLING = 'u-sibling';
/** Teaches A1 but holds the grant in another tenant only. */
const FOREIGN = 'u-foreign';
/** Teaches A1; the school A grant was revoked after the intent was captured. */
const REVOKED = 'u-revoked';

const PRIVILEGED = ['admin', 'school_admin', 'principal', 'owner'];

function grant(principal: string, org: string, tenant = T): Row {
  return {
    id: `grant-${principal}-${org}`,
    tenant_id: tenant,
    scope_kind: 'SCHOOL',
    principal_id: principal,
    role: 'teacher',
    status: 'ACTIVE',
    effective_from: past,
    effective_to: null,
    organization_id: org,
  };
}

function section(id: string, classId: string, org: string): Row {
  return {
    id,
    tenant_id: T,
    class_id: classId,
    classes: { organization_id: org },
    programs: null,
  };
}

function teaches(teacher: string, sectionRow: Row, subject: string): Row {
  return {
    tenant_id: T,
    teacher_id: teacher,
    class_section_id: sectionRow.id,
    subject_id: subject,
    effective_to: null,
    class_sections: sectionRow,
    subjects: { id: subject },
  };
}

function world() {
  const school = (id: string, tenant: string) => ({
    id,
    tenant_id: tenant,
    type: 'school',
    is_active: true,
    archived_at: null,
    // An operational leaf, as the membership rule reads it.
    schools: { tenant_id: tenant, is_active: true },
    parent_organization_id: null,
  });
  const subject = (id: string, tenant: string, org: string) => ({
    id,
    tenant_id: tenant,
    department_id: `dep-${org}`,
    departments: { tenant_id: tenant, organization_id: org },
  });
  const subjects = [
    subject(ID.subA, T, 'org-A'),
    subject(ID.subB, T, 'org-B'),
    subject('sub-T', T2, 'org-X'),
  ];
  const assessment = (
    id: string,
    tenant: string,
    subj: Row,
    classId: string,
  ) => ({
    id,
    tenant_id: tenant,
    subject_id: subj.id,
    term_id: ID.term,
    class_section_id: classId,
    max_marks: 100,
    max_marks_exact: '100.0000',
    status: 'draft',
    deleted_at: null,
    subjects: subj,
  });
  const secA1 = section(ID.secA1, 'class-A1', 'org-A');
  const secA2 = section(ID.secA2, 'class-A2', 'org-A');
  const secB1 = section(ID.secB1, 'class-B1', 'org-B');
  const enrol = (student: string, sec: Row) => ({
    tenant_id: T,
    student_id: student,
    class_section_id: sec.id,
    term_id: ID.term,
    deleted_at: null,
    status: 'active',
    class_sections: { tenant_id: T, class_id: sec.class_id },
  });
  const roleRow = (user: string, role: string, org: string) => ({
    tenant_id: T,
    user_id: user,
    role,
    organization_id: org,
  });
  const assessments = [
    assessment(ID.asA, T, subjects[0], 'class-A1'),
    assessment(ID.asB, T, subjects[1], 'class-B1'),
    assessment(ID.asT, T2, subjects[2], 'class-T'),
  ];
  const grades = model([
    {
      id: ID.existing,
      tenant_id: T,
      student_id: ID.stu1,
      subject_id: ID.subA,
      assessment_id: ID.asA,
      class_section_id: ID.secA1,
      term_id: ID.term,
      marks_obtained: 50,
      max_marks: 100,
      entered_by: TEACHER,
      verified_at: null,
      deleted_at: null,
      withdrawn_at: null,
      updated_at: BASE,
      subjects: subjects[0],
      class_sections: secA1,
    },
  ]);
  const db = {
    organizations: model([
      school('org-A', T),
      school('org-B', T),
      school('org-X', T2),
    ]),
    access_grants: model([
      grant(TEACHER, 'org-A'),
      grant(OTHER_CLASS, 'org-A'),
      grant(SIBLING, 'org-B'),
      grant(FOREIGN, 'org-X', T2),
      grant(REVOKED, 'org-A'),
    ]),
    access_grant_revocations: model([
      { tenant_id: T, grant_id: `grant-${REVOKED}-org-A` },
    ]),
    assessments: model(assessments),
    subjects: model(subjects),
    terms: model([{ id: ID.term, tenant_id: T }]),
    students: model(
      [ID.stu1, ID.stu2, ID.stuB].map((id) => ({
        id,
        tenant_id: T,
        deleted_at: null,
      })),
    ),
    student_enrollments: model([
      enrol(ID.stu1, secA1),
      enrol(ID.stu2, secA1),
      enrol(ID.stuB, secB1),
    ]),
    class_sections: model([secA1, secA2, secB1]),
    class_subjects: model([
      teaches(TEACHER, secA1, ID.subA),
      teaches(TEACHER, secB1, ID.subB),
      teaches(OTHER_CLASS, secA2, ID.subA),
      ...[LABEL, NO_GRANT, SIBLING, FOREIGN, REVOKED].map((u) =>
        teaches(u, secA1, ID.subA),
      ),
    ]),
    user_roles: model([
      roleRow(TEACHER, 'teacher', 'org-A'),
      roleRow(TEACHER, 'teacher', 'org-B'),
      roleRow(OTHER_CLASS, 'teacher', 'org-A'),
      ...PRIVILEGED.map((role) => roleRow(LABEL, role, 'org-A')),
      roleRow(NO_GRANT, 'teacher', 'org-A'),
      roleRow(SIBLING, 'teacher', 'org-A'),
      roleRow(FOREIGN, 'teacher', 'org-A'),
      roleRow(REVOKED, 'teacher', 'org-A'),
    ]),
    staff: model([]),
    // The teaching rule reads the holder's live profile.
    profiles: model(
      [TEACHER, OTHER_CLASS, LABEL, NO_GRANT, SIBLING, REVOKED, FOREIGN].map(
        (id) => ({
          id,
          tenant_id: id === FOREIGN ? T2 : T,
          status: 'active',
          archived_at: null,
        }),
      ),
    ),
    timetable_entries: model([]),
    tenants: model([]),
    tenant_lifecycle_transitions: model([]),
    grades,
    $queryRaw: jest.fn((sql: { values: unknown[] }) =>
      Promise.resolve(
        assessments.filter(
          (a) => sql.values.includes(a.id) && sql.values.includes(a.tenant_id),
        ),
      ),
    ),
  };
  const prisma = withOperationDefaults(db, db.user_roles.rows);
  const audit = { log: jest.fn() };
  const upsert = new SyncUpsertService(prisma, audit as never);
  const deleteAuthz = new SyncDeleteAuthzService(prisma);
  const helper = { softDeleteSafe: jest.fn() };
  const operations = new SyncOperationService(
    helper as never,
    upsert,
    deleteAuthz,
    prisma,
  );
  const batch = new SyncOperationBatchService(operations);
  const controller = new SyncOperationController(
    operations,
    batch,
    {} as never,
  );
  return { prisma, grades, upsert, deleteAuthz, helper, controller };
}

function payload(over: Row = {}): Row {
  return {
    id: ID.fresh,
    student_id: ID.stu2,
    subject_id: ID.subA,
    assessment_id: ID.asA,
    class_section_id: ID.secA1,
    term_id: ID.term,
    marks_obtained: 7,
    max_marks: 100,
    ...over,
  };
}

/** A live update of the existing grade (entered by TEACHER). */
const UPDATE = payload({
  id: ID.existing,
  student_id: ID.stu1,
  marks_obtained: 61,
  _base_updated_at: BASE.toISOString(),
});

let seq = 0;
function intent(
  operationId: 'grades.upsert' | 'grades.delete',
  body: Row | undefined,
  recordId = String(body?.id ?? ID.existing),
): SyncOperationRecordDto {
  seq += 1;
  const digestPayload = body ?? {};
  return {
    operation_id: operationId,
    intent_id: `10000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    idempotency_key: `intent-grade-${seq}`,
    semantic_digest: semanticDigest(operationId, recordId, digestPayload),
    sequence: seq,
    dependencies: [],
    record_id: recordId,
    ...(body ? { payload: body } : {}),
    ...(operationId === 'grades.upsert' && recordId === ID.existing
      ? { base_version: BASE.toISOString() }
      : {}),
  } as SyncOperationRecordDto;
}

function req(user: string, roles: string[], extra: Row = {}) {
  return {
    user: { sub: user, tenant_id: T, ...extra },
    userRoles: roles,
  } as never;
}

async function outcome(work: Promise<unknown>): Promise<unknown> {
  return work.then(
    () => 'admitted',
    (e: unknown) => e,
  );
}

function expectRefused(error: unknown) {
  expect(error).toBeInstanceOf(DomainException);
  const domain = error as DomainException;
  expect([
    ErrorCode.OPERATION_NOT_PERMITTED,
    ErrorCode.RESOURCE_NOT_FOUND,
  ]).toContain(domain.code);
  expect(JSON.stringify(domain.getResponse())).not.toMatch(
    /u-|org-|grant-|tenant-/i,
  );
}

const CASES: Array<[string, string, string[], Row]> = [
  ['no grant (teacher label, assigned)', NO_GRANT, ['teacher'], payload()],
  ['a privileged label only', LABEL, PRIVILEGED, payload()],
  ['exam_officer label only', LABEL, ['exam_officer'], payload()],
  ["another class's teacher", OTHER_CLASS, ['teacher'], payload()],
  ['a grant in the sibling school', SIBLING, ['teacher'], payload()],
  [
    'a target in the sibling school',
    TEACHER,
    ['teacher'],
    payload({
      id: ID.freshB,
      student_id: ID.stuB,
      subject_id: ID.subB,
      assessment_id: ID.asB,
      class_section_id: ID.secB1,
    }),
  ],
  ['a grant in another tenant', FOREIGN, ['teacher'], payload()],
  [
    'a target in another tenant',
    TEACHER,
    ['teacher'],
    payload({ id: ID.freshT, assessment_id: ID.asT }),
  ],
  ['a revoked grant replayed', REVOKED, ['teacher'], payload()],
];

describe('FR-004 sync grade create: the direct route grant and narrowing', () => {
  it.each(CASES)(
    'refuses %s and writes nothing',
    async (_, user, roles, body) => {
      const { upsert, grades } = world();
      const error = await outcome(
        upsert.upsert('grades', body, user, T, roles),
      );
      if (user === OTHER_CLASS) {
        expect(error).toMatchObject({ status: 403 });
      } else {
        expectRefused(error);
      }
      expect(grades.create).not.toHaveBeenCalled();
      expect(grades.update).not.toHaveBeenCalled();
    },
  );

  it('admits the legitimate teacher and records them as the author', async () => {
    const { upsert, grades } = world();
    const res = await upsert.upsert('grades', payload(), TEACHER, T, [
      'teacher',
    ]);
    expect(res.created).toBe(true);
    expect(grades.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ entered_by: TEACHER, tenant_id: T }),
    });
  });

  it('refuses before reading any reference (no existence oracle)', async () => {
    const { upsert, prisma } = world();
    const missing = payload({
      student_id: 'e0000000-0000-4000-8000-0000000000ee',
    });
    const a = await outcome(
      upsert.upsert('grades', missing, NO_GRANT, T, ['teacher']),
    );
    const b = await outcome(
      upsert.upsert('grades', payload(), NO_GRANT, T, ['teacher']),
    );
    expectRefused(a);
    expect((a as DomainException).getResponse()).toEqual(
      (b as DomainException).getResponse(),
    );
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });
});

describe('FR-004 sync grade update: the PATCH /grades/:id grant and narrowing', () => {
  const UPDATE_CASES = CASES.filter(([name]) => !name.startsWith('a target'));

  it.each(UPDATE_CASES)(
    'refuses %s and leaves the grade unchanged',
    async (_, user, roles) => {
      const { upsert, grades } = world();
      const error = await outcome(
        upsert.upsert('grades', UPDATE, user, T, roles),
      );
      expect(error).not.toBe('admitted');
      expect(grades.update).not.toHaveBeenCalled();
      expect(grades.rows[0].marks_obtained).toBe(50);
    },
  );

  it('admits the teacher who entered it, through the same grant on the grade', async () => {
    const { upsert, grades } = world();
    const res = await upsert.upsert('grades', UPDATE, TEACHER, T, ['teacher']);
    expect(res.created).toBe(false);
    expect(grades.rows[0].marks_obtained).toBe(61);
    expect(grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: { in: [ID.existing] },
          tenant_id: T,
        }),
      }),
    );
  });
});

describe('FR-004 sync grade delete: refused for everyone, as DELETE /grades/:id', () => {
  it.each([
    ['the author', TEACHER, ['teacher']],
    ...CASES.map(([name, user, roles]) => [name, user, roles] as const),
  ])('refuses %s before any read', async (_, user, roles) => {
    const { deleteAuthz, grades } = world();
    const error = await outcome(
      deleteAuthz.assertCanDelete('grades', ID.existing, T, user, [...roles]),
    );
    expect(error).toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(grades.findFirst).not.toHaveBeenCalled();
  });
});

describe('FR-004 POST /sync/intents and /sync/intents/batch', () => {
  it.each([
    ['create', () => payload()],
    ['update', () => UPDATE],
  ])(
    'single %s: no grant, a label only and a revoked grant are refused; the teacher is admitted',
    async (_, body) => {
      for (const [user, roles] of [
        [NO_GRANT, ['teacher']],
        [LABEL, PRIVILEGED],
        [REVOKED, ['teacher']],
      ] as const) {
        const { controller, grades } = world();
        const error = await outcome(
          controller.submit(
            req(user, [...roles]),
            intent('grades.upsert', body()),
          ),
        );
        expect(error).not.toBe('admitted');
        expect(grades.create).not.toHaveBeenCalled();
        expect(grades.update).not.toHaveBeenCalled();
      }
      const { controller } = world();
      await expect(
        controller.submit(
          req(TEACHER, ['teacher']),
          intent('grades.upsert', body()),
        ),
      ).resolves.toMatchObject({ success: true });
    },
  );

  it('single delete: refused for the author, with no effect', async () => {
    const { controller, helper } = world();
    const error = await outcome(
      controller.submit(
        req(TEACHER, ['teacher']),
        intent('grades.delete', undefined),
      ),
    );
    expect(error).toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(helper.softDeleteSafe).not.toHaveBeenCalled();
  });

  it('batch: each item is checked alone; a refused item neither admits nor leaks the others', async () => {
    const { controller, grades, helper } = world();
    const results = await controller.submitBatch(req(REVOKED, ['teacher']), {
      items: [
        intent('grades.upsert', payload()),
        intent('grades.upsert', UPDATE),
      ],
    });
    expect(results.map((r) => r.status)).toEqual([
      'UNAUTHORIZED',
      'UNAUTHORIZED',
    ]);
    const mixed = world();
    const out = await mixed.controller.submitBatch(req(TEACHER, ['teacher']), {
      items: [
        intent(
          'grades.upsert',
          payload({
            id: ID.freshB,
            student_id: ID.stuB,
            subject_id: ID.subB,
            assessment_id: ID.asB,
            class_section_id: ID.secB1,
          }),
        ),
        intent('grades.upsert', payload()),
        intent('grades.delete', undefined),
      ],
    });
    expect(out.map((r) => r.status)).toEqual([
      'REJECTED',
      'COMMITTED',
      'UNAUTHORIZED',
    ]);
    expect(JSON.stringify(out)).not.toMatch(/org-|u-|grant-/);
    expect(mixed.grades.create).toHaveBeenCalledTimes(1);
    expect(grades.create).not.toHaveBeenCalled();
    expect(helper.softDeleteSafe).not.toHaveBeenCalled();
  });

  it('the principal acts only as itself: an impersonated grade write is refused on the single and the batch route', async () => {
    const { controller, grades } = world();
    const impersonated = req(TEACHER, ['teacher'], {
      actorSub: 'u-support',
      impersonationSessionId: 'session-1',
    });
    await expect(
      controller.submit(impersonated, intent('grades.upsert', payload())),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    const out = await controller.submitBatch(impersonated, {
      items: [intent('grades.upsert', payload())],
    });
    expect(out.map((r) => r.status)).toEqual(['UNAUTHORIZED']);
    expect(grades.create).not.toHaveBeenCalled();
  });
});

/**
 * INV-AUTHZ-025 (PLATFORM_INVARIANTS_SPEC: "A missing, deleted, or
 * unauthorized target MUST remain indistinguishable"): on POST /sync/intents
 * the base-version answers (SYNC.BASE_VERSION.REQUIRED / .STALE) depend on
 * whether the record exists, so they run only after the table's own
 * authorization has admitted the caller (sync-target-admitted). Before this,
 * an update of an existing grade without base_version answered 400 REQUIRED
 * to anyone, while a fresh id reached the grant check.
 */
describe('INV-AUTHZ-025 POST /sync/intents: the base-version answer never precedes authorization', () => {
  const ORACLE_CASES: Array<[string, string, string[]]> = [
    ['no grant (teacher label, assigned)', NO_GRANT, ['teacher']],
    ['a privileged label only', LABEL, PRIVILEGED],
    ["another class's teacher", OTHER_CLASS, ['teacher']],
    ['a grant in the sibling school', SIBLING, ['teacher']],
    ['a grant in another tenant', FOREIGN, ['teacher']],
    ['a revoked grant replayed', REVOKED, ['teacher']],
  ];
  const { _base_updated_at: _omit, ...EXISTING_BODY } = UPDATE;
  /** An update of the existing grade with no base, or with `base`. */
  function existing(base?: string): SyncOperationRecordDto {
    const op = intent('grades.upsert', EXISTING_BODY);
    const { base_version: _drop, ...rest } = op;
    return (base ? { ...rest, base_version: base } : rest) as never;
  }
  function fresh(base?: string): SyncOperationRecordDto {
    const op = intent('grades.upsert', payload());
    return (base ? { ...op, base_version: base } : op) as never;
  }
  function answer(error: unknown) {
    expect(error).not.toBe('admitted');
    const e = error as DomainException;
    return {
      type: e.constructor.name,
      status: e.getStatus(),
      code: e.code,
      body: JSON.stringify(e.getResponse()),
    };
  }
  const STALE = new Date(BASE.getTime() - 3_600_000).toISOString();

  it.each(ORACLE_CASES)(
    'single: %s gets the same refusal for the existing grade and a fresh id, missing or stale base alike',
    async (_, user, roles) => {
      const { controller, grades, prisma } = world();
      const onExisting = answer(
        await outcome(controller.submit(req(user, roles), existing())),
      );
      const onStale = answer(
        await outcome(controller.submit(req(user, roles), existing(STALE))),
      );
      const onFresh = answer(
        await outcome(controller.submit(req(user, roles), fresh())),
      );
      expect(onExisting).toEqual(onFresh);
      expect(onStale).toEqual(onFresh);
      expect(onExisting.code).not.toBe(ErrorCode.SYNC_BASE_VERSION_REQUIRED);
      expect(onStale.code).not.toBe(ErrorCode.SYNC_BASE_VERSION_STALE);
      expect(onExisting.body).not.toMatch(/updated_at|server_/);
      expect(prisma.sync_operation_intents.createMany).not.toHaveBeenCalled();
      expect(grades.create).not.toHaveBeenCalled();
      expect(grades.update).not.toHaveBeenCalled();
    },
  );

  it.each(ORACLE_CASES)(
    'batch: %s gets the same item outcome for the existing grade and a fresh id',
    async (_, user, roles) => {
      const { controller, grades } = world();
      const out = await controller.submitBatch(req(user, roles), {
        items: [existing(), existing(STALE), fresh()],
      });
      const shapes = out.map(({ status, code }) => ({ status, code }));
      expect(shapes[0]).toEqual(shapes[2]);
      expect(shapes[1]).toEqual(shapes[2]);
      // 403 (no grant here) or the identical not-found of a school the grant
      // does not cover; never the base-version REJECTED.
      expect(['UNAUTHORIZED', 'REJECTED']).toContain(shapes[0].status);
      expect(shapes[0].code).not.toBe(ErrorCode.SYNC_BASE_VERSION_REQUIRED);
      expect(grades.create).not.toHaveBeenCalled();
      expect(grades.update).not.toHaveBeenCalled();
    },
  );

  it('the authorized teacher still gets 400 SYNC.BASE_VERSION.REQUIRED (and STALE) for the existing grade, with nothing claimed or written', async () => {
    const { controller, grades, prisma } = world();
    const missing = await outcome(
      controller.submit(req(TEACHER, ['teacher']), existing()),
    );
    expect(missing).toBeInstanceOf(DomainException);
    expect((missing as DomainException).code).toBe(
      ErrorCode.SYNC_BASE_VERSION_REQUIRED,
    );
    expect((missing as DomainException).getStatus()).toBe(400);
    const stale = await outcome(
      controller.submit(req(TEACHER, ['teacher']), existing(STALE)),
    );
    expect((stale as DomainException).code).toBe(ErrorCode.SYNC_CONFLICT);
    expect(prisma.sync_operation_intents.createMany).not.toHaveBeenCalled();
    expect(grades.update).not.toHaveBeenCalled();
    const out = await controller.submitBatch(req(TEACHER, ['teacher']), {
      items: [existing(), fresh()],
    });
    expect(out.map(({ status, code }) => [status, code])).toEqual([
      ['REJECTED', ErrorCode.SYNC_BASE_VERSION_REQUIRED],
      ['COMMITTED', undefined],
    ]);
    expect(grades.create).toHaveBeenCalledTimes(1);
  });
});
