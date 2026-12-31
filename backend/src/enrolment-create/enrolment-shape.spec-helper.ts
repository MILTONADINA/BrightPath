/**
 * In-memory tables for the enrolment-create response-shape specs
 * (INV-CONTRACT-023). A created row carries every column of its table with
 * the database defaults, so a mapper that leaked a column would be caught;
 * `findFirst` returns the stored row (the services replay by intent).
 */
type Row = Record<string, unknown>;

export const SHAPE_NOW = new Date('2026-11-20T09:30:00.000Z');

const DEFAULTS: Record<string, Row> = {
  enrolment_memberships: { created_at: SHAPE_NOW },
  enrolment_prerequisite_policy_versions: {
    configuration: null,
    published_by: null,
    published_at: null,
    intent_id: null,
    request_digest: null,
    publish_intent_id: null,
    created_at: SHAPE_NOW,
  },
  enrolment_prerequisite_records: {
    authorized_at: SHAPE_NOW,
    consumed_at: null,
    consumed_by_membership_id: null,
    intent_id: null,
    request_digest: null,
  },
};

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value === null) return row[key] === null;
    const list = (value as { in?: unknown[] }).in;
    return list ? list.includes(row[key]) : row[key] === value;
  });
}

export function enrolmentShapeTx(seed: Record<string, Row[]> = {}) {
  const tables: Record<string, Row[]> = { ...seed };
  let next = 0;
  const table = (name: string) => ({
    findFirst: ({ where }: { where?: Row }) =>
      Promise.resolve(
        (tables[name] ?? []).find((row) => matches(row, where)) ?? null,
      ),
    findMany: ({ where }: { where?: Row } = {}) =>
      Promise.resolve(
        (tables[name] ?? []).filter((row) => matches(row, where)),
      ),
    count: ({ where }: { where?: Row } = {}) =>
      Promise.resolve(
        (tables[name] ?? []).filter((row) => matches(row, where)).length,
      ),
    create: ({ data }: { data: Row }) => {
      next += 1;
      const row = {
        id: `00000000-0000-4000-8000-${String(next).padStart(12, '0')}`,
        ...DEFAULTS[name],
        ...data,
      };
      (tables[name] ??= []).push(row);
      return Promise.resolve({ ...row });
    },
    updateMany: ({ where, data }: { where?: Row; data: Row }) => {
      const hits = (tables[name] ?? []).filter((row) => matches(row, where));
      for (const row of hits) Object.assign(row, data);
      return Promise.resolve({ count: hits.length });
    },
  });
  const tx = {
    $executeRaw: () => Promise.resolve(0),
    enrolment_memberships: table('enrolment_memberships'),
    enrolment_membership_ends: table('enrolment_membership_ends'),
    student_enrollments: table('student_enrollments'),
    enrolment_prerequisite_policy_versions: table(
      'enrolment_prerequisite_policy_versions',
    ),
    enrolment_prerequisite_records: table('enrolment_prerequisite_records'),
    students: table('students'),
    academic_cohort_versions: table('academic_cohort_versions'),
    academic_calendar_versions: table('academic_calendar_versions'),
    academic_years: table('academic_years'),
    organizations: table('organizations'),
    tenants: {
      findUnique: ({ where }: { where: Row }) =>
        table('tenants').findFirst({ where }),
    },
  };
  return { tables, tx };
}
