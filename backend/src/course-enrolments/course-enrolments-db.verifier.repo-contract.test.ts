import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Independent verifier probes for FR-020 (feature 89) on the replayed chain,
 * frozen commit 7554073b5f. The first three cases FAIL on that commit and
 * state what a repair must hold. The last two PASS on it and exist because no
 * collected test failed when their guard was removed from the migration.
 */

jest.setTimeout(600_000);

const MIGRATIONS = resolve(__dirname, '../../../supabase/migrations');
const MIGRATION = readdirSync(MIGRATIONS).find((name) =>
  /^202612230160\d\d_tertiary_course_enrolments\.sql$/.test(name),
) as string;

const uid = (kind: number, n: number) =>
  `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;

const TENANT = uid(1, 1);
const ORG = uid(2, 1);
const STUDENT = uid(3, 1);
const YEAR = uid(4, 1);
const COURSE = uid(5, 1);
const O1 = uid(6, 1);
const O2 = uid(6, 2);
const ACTOR = uid(7, 1);
const AGGREGATE = uid(8, 1);
const SEAT = uid(9, 1);
const DROP = uid(11, 1);

const E = 'public.tertiary_course_enrolments';
const X = 'public.tertiary_course_enrolment_ends';

type Step = {
  label: string;
  sql?: string;
  insert?: string;
  row?: Record<string, unknown>;
  fill?: boolean;
};
type Result = {
  label: string;
  rows: Record<string, unknown>[];
  error?: string;
};

const insert = (
  label: string,
  table: string,
  row: Record<string, unknown>,
): Step => ({ label, insert: table, row, fill: true });

const scope = { tenant_id: TENANT, organization_id: ORG };

const BEFORE: Step[] = [
  { label: 'replica', sql: 'SET session_replication_role = replica' },
  insert('tenant', 'tenants', { id: TENANT }),
  insert('org', 'organizations', {
    id: ORG,
    tenant_id: TENANT,
    type: 'school',
  }),
  insert('student', 'students', { id: STUDENT, ...scope }),
  insert('year', 'academic_years', { id: YEAR, tenant_id: TENANT }),
  insert('course', 'courses', { id: COURSE, tenant_id: TENANT }),
  ...[O1, O2].map((id, i) =>
    insert(`offering-${i}`, 'course_offerings', {
      id,
      ...scope,
      course_id: COURSE,
      academic_year_id: YEAR,
      semester: 1,
    }),
  ),
  { label: 'origin', sql: 'SET session_replication_role = DEFAULT' },
  {
    label: 'platform-default-grants',
    sql: `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role`,
  },
];

const enrolment = (label: string): Step => ({
  label,
  sql: `SELECT x.reason FROM ${E} e LEFT JOIN ${X} x ON x.enrolment_id = e.id
         WHERE e.offering_id = '${O1}'`,
});

const STEPS: Step[] = [
  insert('aggregate', 'tertiary_registration_aggregates', {
    id: AGGREGATE,
    ...scope,
    student_id: STUDENT,
    academic_year_id: YEAR,
    semester: 1,
    intent_id: 'verifier-intent',
    base_version: 0,
    created_by: ACTOR,
  }),
  insert('seat', 'tertiary_course_reservations', {
    id: SEAT,
    ...scope,
    aggregate_id: AGGREGATE,
    offering_id: O1,
    student_id: STUDENT,
    outcome: 'reserved',
  }),
  insert('drop', 'tertiary_registration_transitions', {
    id: DROP,
    ...scope,
    student_id: STUDENT,
    academic_year_id: YEAR,
    semester: 1,
    kind: 'drop',
    intent_id: 'verifier-drop',
    transition_id: 'verifier-drop',
    offering_id: O1,
    from_version: 1,
    to_version: 2,
    actor_id: ACTOR,
  }),
  {
    label: 'drop-seat',
    sql: `UPDATE public.tertiary_course_reservations SET outcome = 'dropped' WHERE id = '${SEAT}'`,
  },
  enrolment('recorded'),

  {
    label: 'privileges',
    sql: `SELECT t.name AS table_name, p.name AS privilege
            FROM unnest(ARRAY['${E}', '${X}']) AS t(name),
                 unnest(ARRAY['UPDATE', 'DELETE', 'TRUNCATE']) AS p(name)
           WHERE has_table_privilege('service_role', t.name, p.name)`,
  },
  { label: 'as-backend', sql: 'SET ROLE service_role' },
  {
    label: 'trigger-delete',
    sql: `CREATE TEMP TABLE verifier_scratch (x int);
          CREATE FUNCTION pg_temp.verifier_wipe() RETURNS trigger LANGUAGE plpgsql AS $f$
          BEGIN DELETE FROM ${X}; DELETE FROM ${E}; RETURN NEW; END $f$;
          CREATE TRIGGER verifier_wipe AFTER INSERT ON verifier_scratch
            FOR EACH ROW EXECUTE FUNCTION pg_temp.verifier_wipe();
          INSERT INTO verifier_scratch VALUES (1);`,
  },
  { label: 'as-owner', sql: 'RESET ROLE' },
  enrolment('after-trigger-delete'),

  { label: 'truncate', sql: `TRUNCATE ${E} CASCADE` },
  insert('released-seat', 'tertiary_course_reservations', {
    id: uid(9, 2),
    ...scope,
    aggregate_id: AGGREGATE,
    offering_id: O2,
    student_id: STUDENT,
    outcome: 'dropped',
  }),
  {
    label: 'released-seat-enrolment',
    sql: `SELECT id FROM ${E} WHERE offering_id = '${O2}'`,
  },
];

/** Its own database: the case above may have emptied the append-only tables. */
const RESURRECTION: Step[] = [
  ...STEPS.slice(0, 5),
  { label: 'as-backend', sql: 'SET ROLE service_role' },
  {
    label: 'delete-transition',
    sql: `DELETE FROM public.tertiary_registration_transitions WHERE id = '${DROP}'`,
  },
  { label: 'as-owner', sql: 'RESET ROLE' },
  enrolment('after-delete-transition'),
];

function replay(steps: Step[]) {
  return JSON.parse(
    execFileSync(
      process.execPath,
      [join(__dirname, 'course-enrolments-pglite-runner.mjs')],
      {
        input: JSON.stringify({
          migrationsDir: MIGRATIONS,
          migration: MIGRATION,
          before: BEFORE,
          steps,
        }),
        cwd: resolve(__dirname, '../..'),
        maxBuffer: 32 * 1024 * 1024,
      },
    ).toString(),
  ) as { seeded: Result[]; applied: string | null; results: Result[] };
}

describe('FR-020 independent verifier probes', () => {
  let main: ReturnType<typeof replay>;
  let resurrection: ReturnType<typeof replay>;
  const found = (out: ReturnType<typeof replay>, label: string): Result => {
    const step = out.results.find((r) => r.label === label);
    if (!step) throw new Error(`no step ${label}`);
    return step;
  };
  const rows = (out: ReturnType<typeof replay>, label: string) => {
    const step = found(out, label);
    if (step.error) throw new Error(`${label}: ${step.error}`);
    return step.rows;
  };

  beforeAll(() => {
    main = replay(STEPS);
    resurrection = replay(RESURRECTION);
    for (const out of [main, resurrection]) {
      expect(out.applied).toBeNull();
      expect(out.seeded.filter((r) => r.error)).toEqual([]);
      expect(rows(out, 'recorded')).toEqual([{ reason: 'dropped' }]);
    }
  });

  it('AC1 the backend role holds no UPDATE, DELETE or TRUNCATE on the append-only tables', () => {
    expect(rows(main, 'privileges')).toEqual([]);
  });

  it('AC1 the backend role cannot delete append-only rows from inside a trigger of its own', () => {
    expect(rows(main, 'after-trigger-delete')).toEqual([{ reason: 'dropped' }]);
  });

  it('AC5 deleting a drop transition never brings the dropped enrolment back into force', () => {
    expect(rows(resurrection, 'after-delete-transition')).toEqual([
      { reason: 'dropped' },
    ]);
  });

  it('AC7 the enrolment table refuses TRUNCATE by its own guard, not only the end table', () => {
    expect(found(main, 'truncate').error).toMatch(
      /tertiary_course_enrolments rows are append-only/,
    );
  });

  it('AC7 a seat that is not reserved when inserted starts no enrolment', () => {
    expect(found(main, 'released-seat').error).toBeUndefined();
    expect(rows(main, 'released-seat-enrolment')).toEqual([]);
  });
});
