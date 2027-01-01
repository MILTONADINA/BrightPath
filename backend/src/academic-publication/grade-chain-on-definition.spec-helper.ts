import { academicAuthorityRows } from './academic-factor.spec-helper';
/**
 * One in-memory store for the grade chain on a definition: the define path, the
 * grant tables and the grade lifecycle. Two admitted people and, at a sibling
 * school, two people holding the same roles. Nobody has a `user_roles` row.
 */
import { randomUUID } from 'node:crypto';
import {
  ORG,
  SUBJECT,
  TENANT,
  USER,
  makeTx,
  seedWorld,
} from '../academic/academic-structure-wired.spec-helper';
import { FakeAcademicDb } from './academic-publication.spec-helper';
import { selectQueueIds } from './grade-review-queue-postgres.spec-helper';

export const TEACHER = USER;
export const ADMIN = '40000000-0000-4000-8000-0000000000ad';
export const SIBLING_ORG = '22222222-2222-4222-8222-2222222222bb';
export const SIBLING_TEACHER = '40000000-0000-4000-8000-0000000000b1';
export const SIBLING_ADMIN = '40000000-0000-4000-8000-0000000000b2';
const LEARNERS = [
  '66666666-6666-4666-8666-666666666661',
  '66666666-6666-4666-8666-666666666662',
];

type Row = Record<string, unknown>;

/** The fake table ignores OR; the list's assignment match is an OR. */
function storedAssessments(table: Row) {
  const findMany = table.findMany as (args: { where: Row }) => Promise<Row[]>;
  return {
    findFirst: table.findFirst,
    findMany: async (args: { where: Row }) => {
      const either = args.where.OR as Row[] | undefined;
      const rows = await findMany(args);
      return either
        ? rows.filter((row) =>
            either.some((branch) =>
              Object.entries(branch).every(([k, v]) => row[k] === v),
            ),
          )
        : rows;
    },
  };
}

/**
 * One store for the define path, the grant tables and the grade lifecycle.
 * `storedLegacy` answers the legacy `assessments` reads from the query's own
 * predicates, its OR branches included, for a proof that seeds rows there.
 */
export function world(options: { storedLegacy?: boolean } = {}) {
  const seed = seedWorld();
  const define = makeTx(seed);
  const db = new FakeAcademicDb();
  db.tables.tenants = [
    { id: TENANT, status: 'active', is_active: true, timezone: 'UTC' },
  ];
  db.tables.organizations = [
    {
      id: ORG,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
    {
      id: SIBLING_ORG,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
  ];
  const people: [string, string, string][] = [
    [TEACHER, 'teacher', ORG],
    [ADMIN, 'school_administrator', ORG],
    [SIBLING_TEACHER, 'teacher', SIBLING_ORG],
    [SIBLING_ADMIN, 'school_administrator', SIBLING_ORG],
  ];
  db.tables.profiles = people.map(([id, , organization_id]) => ({
    id,
    tenant_id: TENANT,
    organization_id,
    school_id: null,
  }));
  db.tables.user_roles = [];
  db.tables.access_grants = people.map(([principal_id, role, school]) => ({
    id: randomUUID(),
    tenant_id: TENANT,
    scope_kind: 'SCHOOL',
    organization_id: school,
    principal_id,
    role,
    status: 'ACTIVE',
    effective_from: new Date(Date.now() - 86_400_000),
    effective_to: null,
  }));
  // The define seed matches on relations; a stored assignment also has its section.
  const SECTION = '44444444-4444-4444-8444-444444444441';
  db.tables.class_subjects = seed.class_subjects.map((row) => ({
    effective_to: null,
    ...row,
    class_section_id: SECTION,
    subjects: { id: SUBJECT, name: 'Mathematics' },
    class_sections: {
      id: SECTION,
      name: 'Form 2 East',
      ...(row.class_sections as Row),
    },
  }));
  db.tables.student_enrollments = LEARNERS.map((student_id, i) => ({
    id: randomUUID(),
    tenant_id: TENANT,
    student_id,
    deleted_at: null,
    status: 'enrolled',
    students: {
      admission_number: `A-${i + 1}`,
      profiles: { full_name: `Learner ${i + 1}` },
    },
  }));
  // Both schools have signed one, so a sibling is refused for whose grade it
  // is, never because their own school is not set up.
  db.tables.academic_publication_policies = [ORG, SIBLING_ORG].map(
    (organization_id) => ({
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id,
      version: 1,
      moderation_required: false,
      appeal_enabled: false,
      appeal_window_days: null,
      appeal_evidence_minimum: null,
      bulk_attendance_enabled: false,
      bulk_grade_draft_enabled: false,
      signed_at: new Date(),
      superseded_at: null,
    }),
  );
  db.tables.assessments = []; // no legacy row anywhere
  db.tables.assessment_definitions = seed.definitions;
  db.tables.assessment_definition_versions = seed.versions;

  const base = () => db.asPrisma() as unknown as Record<string, Row>;
  /**
   * A definition as the list reads select it, chosen by the query's own
   * predicates: a sibling school's list must not be kinder than the database.
   */
  const listed = async (where: Row) => {
    const rows = await (
      base().assessment_definitions.findMany as (a: unknown) => Promise<Row[]>
    )({ where });
    return rows.map((d) => ({
      ...d,
      subjects: { id: SUBJECT, name: 'Mathematics', code: 'MATH' },
      classes: { id: d.cohort_id, name: 'Form 2' },
      terms: { name: 'Term 1', is_current: true },
      assessment_definition_versions: (seed.versions as Row[]).filter(
        (v) => v.definition_id === d.id,
      ),
    }));
  };
  const prisma: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_, key: string) => {
        if (key === 'then') return undefined;
        if (key === '$transaction')
          return (work: (tx: unknown) => unknown) => work(prisma);
        if (key === '$queryRaw')
          return (query: { text?: string; values?: unknown[] }) =>
            academicAuthorityRows(query) ??
            (query?.text?.includes('grade_versions')
              ? Promise.resolve(
                  selectQueueIds(
                    db.rows('grade_versions') as never,
                    query as never,
                  ),
                )
              : define.$queryRaw());
        // The legacy table stays empty; every read answers from its rows.
        if (key === 'assessments' && options.storedLegacy)
          return storedAssessments(base().assessments);
        if (key === 'assessments')
          return {
            count: () => Promise.resolve(db.rows('assessments').length),
            findMany: () => Promise.resolve(db.rows('assessments')),
            findFirst: () => Promise.resolve(db.rows('assessments')[0] ?? null),
          };
        if (key === 'assessment_definitions')
          return {
            ...base().assessment_definitions,
            create: define.assessment_definitions.create,
            findFirst: (args: { where: Row; select?: Row }) =>
              args.select?.subjects
                ? listed(args.where).then((rows) => rows[0] ?? null)
                : (
                    base().assessment_definitions.findFirst as (
                      a: unknown,
                    ) => unknown
                  )(args),
            findMany: ({ where }: { where: Row }) => listed(where),
            count: ({ where }: { where: Row }) =>
              listed(where).then((rows) => rows.length),
          };
        if (
          [
            'terms',
            'classes',
            'assessment_policy_versions',
            'academic_effect_intents',
            'assessment_definition_version_actors',
          ].includes(key)
        )
          return (define as unknown as Row)[key];
        if (key === 'assessment_definition_versions')
          return define.assessment_definition_versions;
        const own = (db as unknown as Row)[key];
        return own ?? (define as unknown as Row)[key];
      },
    },
  );
  return { db, seed, prisma: prisma as never };
}
