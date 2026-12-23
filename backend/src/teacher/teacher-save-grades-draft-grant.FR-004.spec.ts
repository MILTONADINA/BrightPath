import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TeacherAssessmentsService } from './teacher-assessments.service';
import { TeacherAssessmentsController } from './teacher-assessments.controller';

/**
 * Feature 01 FR-004 ("The platform MUST save one authorized learner assessment
 * grade draft with exact base and provenance") and Write scope ("a role label
 * or rank (`teacher`, `hod`, `exam_officer`, `principal`) grants none"):
 * POST /teacher/assessments/:assessmentId/grades writes grade marks, so it
 * needs BP-GRADE-DRAFT-001 in the school of the assessment's subject
 * department, exactly as POST /grades (grades-write-authority.helper). Before
 * this, the route was admitted by the @Roles(TEACHER, ADMIN) label plus the
 * teaching-assignment check only, so an `admin` label (privileged bypass) or
 * a teacher with no grant wrote marks.
 *
 * The fake database applies every where-predicate it is given, so a dropped
 * tenant or school predicate changes the outcome.
 */
type Row = Record<string, unknown>;

function matches(row: Row | undefined, where: Row): boolean {
  if (!row) return false;
  return Object.entries(where).every(([key, want]) => {
    if (key === 'AND') return (want as Row[]).every((w) => matches(row, w));
    if (key === 'OR') return (want as Row[]).some((w) => matches(row, w));
    const have = row[key];
    if (want === null) return have === null || have === undefined;
    if (typeof want !== 'object' || want instanceof Date) return have === want;
    const ops = want as Row;
    if ('is' in ops) return matches(have as Row, ops.is as Row);
    const time = (v: unknown) => (v instanceof Date ? v.getTime() : v);
    const known = ['in', 'lte', 'gte', 'gt'];
    if (!Object.keys(ops).some((k) => known.includes(k)))
      return matches(have as Row, ops);
    if ('in' in ops && !(ops.in as unknown[]).includes(have)) return false;
    if (have === null || have === undefined)
      return !('lte' in ops || 'gte' in ops || 'gt' in ops);
    const h = time(have) as number;
    if ('lte' in ops && !(h <= (time(ops.lte) as number))) return false;
    if ('gte' in ops && !(h >= (time(ops.gte) as number))) return false;
    if ('gt' in ops && !(h > (time(ops.gt) as number))) return false;
    return true;
  });
}

function table(rows: Row[]) {
  const pick = (args: { where?: Row; take?: number }) =>
    rows
      .filter((r) => matches(r, args.where ?? {}))
      .slice(0, args.take ?? rows.length);
  return {
    count: jest.fn((args: { where?: Row }) =>
      Promise.resolve(pick({ where: args.where }).length),
    ),
    findMany: jest.fn((args: { where?: Row; take?: number }) =>
      Promise.resolve(pick(args)),
    ),
    findFirst: jest.fn((args: { where?: Row }) =>
      Promise.resolve(pick({ ...args, take: 1 })[0] ?? null),
    ),
  };
}

const T = 'tenant-A';
const T2 = 'tenant-B';
const past = new Date(Date.now() - 10 * 86_400_000);
const yesterday = new Date(Date.now() - 86_400_000);

function grant(principal: string, org: string, extra: Row = {}): Row {
  return {
    id: `grant-${principal}-${org}`,
    tenant_id: T,
    scope_kind: 'SCHOOL',
    principal_id: principal,
    role: 'teacher',
    status: 'ACTIVE',
    effective_from: past,
    effective_to: null,
    organization_id: org,
    ...extra,
  };
}

function world(grants: Row[] = [], revoked: string[] = []) {
  const school = (id: string, tenant: string) => ({
    id,
    tenant_id: tenant,
    type: 'school',
    is_active: true,
    archived_at: null,
  });
  const assessment = (id: string, tenant: string, org: string | null) => ({
    id,
    tenant_id: tenant,
    organization_id: org,
    subjects: {
      tenant_id: tenant,
      departments: org ? { tenant_id: tenant, organization_id: org } : null,
    },
  });
  const db = {
    organizations: table([
      school('org-A', T),
      school('org-B', T),
      school('org-X', T2),
    ]),
    access_grants: table(grants),
    access_grant_revocations: table(
      revoked.map((id) => ({ tenant_id: T, grant_id: id })),
    ),
    assessments: table([
      assessment('as-A', T, 'org-A'),
      assessment('as-B', T, 'org-B'),
      assessment('as-N', T, null),
      assessment('as-T', T2, 'org-X'),
    ]),
    // The gate reads the grades of the assessments it admits.
    grades: table([]),
  };
  const grades = { saveGrades: jest.fn().mockResolvedValue({ saved: 1 }) };
  const service = new TeacherAssessmentsService(
    db as never,
    {} as never,
    grades as never,
    {} as never,
  );
  return { db, grades, service };
}

const MARKS = [{ student_id: 'stu-1', marks: 7 }];

async function outcome(work: Promise<unknown>) {
  return work.then(
    () => 'admitted',
    (e: unknown) => e,
  );
}

function expectNotPermitted(error: unknown) {
  expect(error).toBeInstanceOf(DomainException);
  const domain = error as DomainException;
  expect(domain.code).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
  expect(domain.getStatus()).toBe(403);
  expect(JSON.stringify(domain.getResponse())).not.toMatch(
    /teacher|admin|org-|as-|grant-/i,
  );
}

describe('POST /teacher/assessments/:assessmentId/grades needs BP-GRADE-DRAFT-001 (FR-004)', () => {
  it('a BP-GRADE-DRAFT-001 holder in the assessment school is admitted to the narrowing write', async () => {
    const { service, grades } = world([grant('teacher-user', 'org-A')]);
    await expect(
      service.saveGrades('as-A', MARKS, 'teacher-user', T, ['teacher']),
    ).resolves.toEqual({ saved: 1 });
    expect(grades.saveGrades).toHaveBeenCalledWith(
      'as-A',
      MARKS,
      'teacher-user',
      T,
      ['teacher'],
    );
  });

  it.each([['teacher'], ['admin'], ['principal'], ['hod'], ['exam_officer']])(
    'the %s label with no grant is refused for an existing and a missing assessment alike, and nothing is written',
    async (label) => {
      const { service, grades, db } = world();
      const existing = await outcome(
        service.saveGrades('as-A', MARKS, 'u', T, [label]),
      );
      const missing = await outcome(
        service.saveGrades('as-none', MARKS, 'u', T, [label]),
      );
      expectNotPermitted(existing);
      expectNotPermitted(missing);
      expect(JSON.stringify((existing as DomainException).getResponse())).toBe(
        JSON.stringify((missing as DomainException).getResponse()),
      );
      expect(db.assessments.findMany).not.toHaveBeenCalled();
      expect(grades.saveGrades).not.toHaveBeenCalled();
    },
  );

  it('a sibling school, another tenant or a school-less subject answers exactly like a missing assessment', async () => {
    const answers: string[] = [];
    for (const id of ['as-B', 'as-T', 'as-N', 'as-none']) {
      const { service, grades } = world([grant('teacher-user', 'org-A')]);
      const error = await outcome(
        service.saveGrades(id, MARKS, 'teacher-user', T, ['teacher']),
      );
      expect(error).toBeInstanceOf(DomainException);
      expect((error as DomainException).code).toBe(
        ErrorCode.RESOURCE_NOT_FOUND,
      );
      expect(grades.saveGrades).not.toHaveBeenCalled();
      answers.push(JSON.stringify((error as DomainException).getResponse()));
    }
    expect(new Set(answers).size).toBe(1);
    expect(answers[0]).not.toMatch(/as-|org-/);
  });

  it('an expired or revoked grant, or a grant of a role without the capability, is refused', async () => {
    const cases: Array<[Row[], string[]]> = [
      [[grant('teacher-user', 'org-A', { effective_to: yesterday })], []],
      [[grant('teacher-user', 'org-A')], ['grant-teacher-user-org-A']],
      [[grant('teacher-user', 'org-A', { role: 'finance_approver' })], []],
      // BP-GRADE-DRAFT-001 is a teacher capability only: the school
      // administrator's approve/publish grant does not imply it.
      [[grant('teacher-user', 'org-A', { role: 'school_administrator' })], []],
    ];
    for (const [grants, revoked] of cases) {
      const { service, grades } = world(grants, revoked);
      expectNotPermitted(
        await outcome(
          service.saveGrades('as-A', MARKS, 'teacher-user', T, ['admin']),
        ),
      );
      expect(grades.saveGrades).not.toHaveBeenCalled();
    }
  });

  it('a grant of another tenant grants nothing here', async () => {
    const { service, grades } = world([
      grant('teacher-user', 'org-X', { tenant_id: T2 }),
    ]);
    expectNotPermitted(
      await outcome(
        service.saveGrades('as-A', MARKS, 'teacher-user', T, ['teacher']),
      ),
    );
    expect(grades.saveGrades).not.toHaveBeenCalled();
  });

  it('an impersonated request is refused before the service is reached', async () => {
    const teacherService = { saveGrades: jest.fn() };
    const controller = new TeacherAssessmentsController(
      teacherService as never,
    );
    await expect(
      controller.saveGrades(
        {
          tenantId: T,
          user: {
            sub: 'teacher-user',
            actorSub: 'support-user',
            impersonationSessionId: 'imp-1',
          },
          userRoles: ['teacher'],
        } as never,
        'as-A',
        { grades: MARKS } as never,
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(teacherService.saveGrades).not.toHaveBeenCalled();
  });
});
