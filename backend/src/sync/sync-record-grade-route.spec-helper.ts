/**
 * Test-only world for POST /sync/record/grades and POST /sync/intents over the
 * real grade authority: a store that applies every predicate it is given, and
 * stored grants. Only the provider sign-in and the release admission are
 * doubled by the specs that use it.
 */
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  SECURITY_SCHOOL,
  SECURITY_TENANT,
  SECURITY_USER,
  securityRoutePrisma,
} from '../common/testing/security-route-principal.spec-helper';

export type Row = Record<string, unknown>;

const id = (n: number) =>
  `a0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const ID = {
  grade: id(1),
  fresh: id(2),
  student: id(4),
  subject: id(5),
  assessment: id(6),
  sectionMine: id(7),
  term: id(8),
  otherStudent: id(9),
  sectionOther: id(10),
  otherTeacher: id(11),
};

/** A second school of the same tenant, where the caller holds nothing. */
export const OTHER_SCHOOL = id(50);

export const SERVER = new Date('2026-06-03T10:00:00.000Z');
export const STALE = '2026-06-03T09:00:00.000Z';

function matches(row: unknown, where: Row): boolean {
  if (!row || typeof row !== 'object') return false;
  const r = row as Row;
  return Object.entries(where).every(([key, want]) => {
    if (key === 'AND') return (want as Row[]).every((w) => matches(r, w));
    if (key === 'OR') return (want as Row[]).some((w) => matches(r, w));
    const have = r[key];
    if (want === undefined) return true;
    if (want === null) return have === null || have === undefined;
    if (typeof want !== 'object' || want instanceof Date) return have === want;
    const ops = want as Row;
    if ('is' in ops) return matches(have, ops.is as Row);
    const known = ['in', 'lte', 'gte', 'gt', 'not'];
    if (!Object.keys(ops).some((k) => known.includes(k)))
      return matches(have, ops);
    const time = (v: unknown) => (v instanceof Date ? v.getTime() : v);
    if ('in' in ops && !(ops.in as unknown[]).includes(have)) return false;
    if ('not' in ops) {
      if (ops.not === null) return have !== null && have !== undefined;
      if (have === ops.not) return false;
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
  const first = (args?: { where?: Row }) =>
    Promise.resolve(pick({ ...args, take: 1 })[0] ?? null);
  return {
    rows,
    findMany: jest.fn((args?: { where?: Row; take?: number }) =>
      Promise.resolve(pick(args)),
    ),
    findFirst: jest.fn(first),
    findUnique: jest.fn(first),
    update: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const row = pick({ where, take: 1 })[0];
      Object.assign(row, data);
      return Promise.resolve(row);
    }),
  };
}

function conflictStore() {
  const base = model([]);
  return {
    ...base,
    createMany: jest.fn(({ data }: { data: Row[] }) => {
      for (const row of data) {
        base.rows.push({ id: id(5000 + base.rows.length), ...row });
      }
      return Promise.resolve({ count: data.length });
    }),
    findFirstOrThrow: jest.fn((args: { where: Row }) => base.findFirst(args)),
  };
}

export interface GradeRouteWorldOptions {
  /** false: the caller holds the stored grant and no user_roles row. */
  roleRow?: boolean;
}

/**
 * The caller teaches `sectionMine`. The stored grade belongs to the learner of
 * `sectionOther` (same school, same subject), entered by another teacher.
 */
export function gradeRouteWorld(options: GradeRouteWorldOptions = {}) {
  const T = SECURITY_TENANT;
  const org = SECURITY_SCHOOL;
  const subject = {
    id: ID.subject,
    tenant_id: T,
    department_id: id(20),
    departments: { tenant_id: T, organization_id: org },
  };
  const section = (sectionId: string, classId: string) => ({
    id: sectionId,
    tenant_id: T,
    class_id: classId,
    classes: { organization_id: org },
    programs: null,
  });
  const mine = section(ID.sectionMine, id(30));
  const other = section(ID.sectionOther, id(31));
  const assessment = {
    id: ID.assessment,
    tenant_id: T,
    subject_id: ID.subject,
    term_id: ID.term,
    class_section_id: mine.class_id,
    max_marks: 100,
    max_marks_exact: '100.0000',
    status: 'draft',
    deleted_at: null,
    subjects: subject,
  };
  const enrol = (student: string, sec: typeof mine) => ({
    tenant_id: T,
    student_id: student,
    class_section_id: sec.id,
    term_id: ID.term,
    deleted_at: null,
    status: 'active',
    class_sections: { tenant_id: T, class_id: sec.class_id },
  });
  const roleRows =
    options.roleRow === false
      ? []
      : [
          {
            tenant_id: T,
            user_id: SECURITY_USER,
            role: 'teacher',
            organization_id: org,
          },
        ];
  const conflicts = conflictStore();
  const grades = model([
    {
      id: ID.grade,
      tenant_id: T,
      student_id: ID.otherStudent,
      subject_id: ID.subject,
      assessment_id: ID.assessment,
      class_section_id: ID.sectionOther,
      term_id: ID.term,
      marks_obtained: 41,
      max_marks: 100,
      remarks: 'PRIVATE',
      entered_by: ID.otherTeacher,
      verified_at: null,
      deleted_at: null,
      withdrawn_at: null,
      organization_id: org,
      students: { deleted_at: null },
      updated_at: SERVER,
      subjects: subject,
      class_sections: other,
    },
  ]);
  const session = securityRoutePrisma();
  const db = {
    ...session,
    user_roles: model(roleRows),
    organizations: model(
      [org, OTHER_SCHOOL].map((schoolId) => ({
        id: schoolId,
        tenant_id: T,
        type: 'school',
        is_active: true,
      })),
    ),
    access_grants: model([
      {
        id: id(40),
        tenant_id: T,
        scope_kind: 'SCHOOL',
        principal_id: SECURITY_USER,
        role: 'teacher',
        status: 'ACTIVE',
        effective_from: new Date(0),
        effective_to: null,
        organization_id: org,
      },
    ]),
    access_grant_revocations: model([]),
    assessments: model([assessment]),
    subjects: model([subject]),
    terms: model([{ id: ID.term, tenant_id: T }]),
    students: model(
      [ID.student, ID.otherStudent].map((studentId) => ({
        id: studentId,
        tenant_id: T,
        deleted_at: null,
      })),
    ),
    student_enrollments: model([
      enrol(ID.student, mine),
      enrol(ID.otherStudent, other),
    ]),
    class_sections: model([mine, other]),
    class_subjects: model([
      {
        tenant_id: T,
        teacher_id: SECURITY_USER,
        class_section_id: mine.id,
        subject_id: ID.subject,
        effective_to: null,
        class_sections: mine,
        subjects: { id: ID.subject },
      },
    ]),
    staff: model([]),
    timetable_entries: model([]),
    tenant_lifecycle_transitions: model([]),
    grades,
    sync_conflicts: conflicts,
    // Two raw reads share the client: the grade write lock names the
    // assessment; anything else is the session's MFA state.
    $queryRaw: jest.fn((sql: { values?: unknown[] }) =>
      sql.values?.includes(ID.assessment)
        ? Promise.resolve([assessment])
        : session.$queryRaw(),
    ),
  };
  const prisma = withOperationDefaults(db, roleRows);
  return { prisma, grades, conflicts, roleRows };
}

/** What a phone sends for the caller's own learner. */
export function ownGradeBody(over: Row = {}): Row {
  return {
    id: ID.fresh,
    student_id: ID.student,
    subject_id: ID.subject,
    assessment_id: ID.assessment,
    class_section_id: ID.sectionMine,
    term_id: ID.term,
    marks_obtained: 7,
    max_marks: 100,
    ...over,
  };
}
