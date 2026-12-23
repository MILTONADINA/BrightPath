import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * FR-020 (feature 89): the database rules of the course enrolment tables, one
 * case per rule, on the replayed chain. The service never breaks them, so only
 * direct SQL can show each one refusing.
 */

jest.setTimeout(600_000);

const MIGRATIONS = resolve(__dirname, '../../../supabase/migrations');
const BLOCK = readdirSync(MIGRATIONS)
  .filter((name) => /^202612230160\d\d_.*\.sql$/.test(name))
  .sort();

const uid = (kind: number, n: number) =>
  `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;

const TENANT = uid(1, 1);
const FOREIGN_TENANT = uid(1, 2);
const SCHOOL = uid(2, 1);
const OTHER_SCHOOL = uid(2, 2);
const FOREIGN_SCHOOL = uid(2, 3);
const LEARNER = uid(3, 1);
const PEER = uid(3, 2);
const FOREIGN_LEARNER = uid(3, 3);
const YEAR = uid(4, 1);
const COURSE = uid(5, 1);
const O1 = uid(6, 1);
const O2 = uid(6, 2);
const O3 = uid(6, 3);
const FOREIGN_OFFERING = uid(6, 4);
const ACTOR = uid(7, 1);
const AGGREGATE = uid(8, 1);
// Its own seats, so a refused row never trips another row's unique key.
const SIDE_AGGREGATE = uid(8, 2);
const SEAT_1 = uid(9, 1);
const SEAT_2 = uid(9, 2);
const SPARE_SEAT = uid(9, 3);
const SECOND_SPARE_SEAT = uid(9, 4);
const DROP = uid(11, 1);
const PEER_DROP = uid(11, 2);
const SCHOOL_DROP = uid(11, 3);

const E = 'public.tertiary_course_enrolments';
const X = 'public.tertiary_course_enrolment_ends';
const T = 'public.tertiary_registration_transitions';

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
const sql = (label: string, statement: string): Step => ({
  label,
  sql: statement,
});

const scope = { tenant_id: TENANT, organization_id: SCHOOL };

const seat = (
  label: string,
  id: string,
  offering: string,
  extra: Record<string, unknown> = {},
) =>
  insert(label, 'tertiary_course_reservations', {
    id,
    ...scope,
    aggregate_id: AGGREGATE,
    offering_id: offering,
    student_id: LEARNER,
    outcome: 'reserved',
    ...extra,
  });

const transition = (
  label: string,
  id: string,
  kind: string,
  offering: string,
  extra: Record<string, unknown> = {},
) =>
  insert(label, 'tertiary_registration_transitions', {
    id,
    ...scope,
    student_id: LEARNER,
    academic_year_id: YEAR,
    semester: 1,
    kind,
    intent_id: label,
    transition_id: label,
    offering_id: offering,
    from_version: 1,
    to_version: 2,
    actor_id: ACTOR,
    ...extra,
  });

/** An enrolment written directly, for the seat that started none. */
const enrolment = (label: string, values: Record<string, string>): Step => {
  const row = {
    tenant_id: `'${TENANT}'`,
    organization_id: `'${SCHOOL}'`,
    student_id: `'${LEARNER}'`,
    offering_id: `'${O3}'`,
    reservation_id: `'${SPARE_SEAT}'`,
    aggregate_id: `'${AGGREGATE}'`,
    ...values,
  };
  return sql(
    label,
    `INSERT INTO ${E} (${Object.keys(row).join(', ')})
     VALUES (${Object.values(row).join(', ')})`,
  );
};

/** An end fact written directly for the live enrolment of O2. */
const endOfSecond = (label: string, values: Record<string, string>): Step => {
  const row = {
    tenant_id: 'e.tenant_id',
    organization_id: 'e.organization_id',
    enrolment_id: 'e.id',
    transition_id: `'${DROP}'`,
    reason: `'dropped'`,
    ended_by: `'${ACTOR}'`,
    ...values,
  };
  return sql(
    label,
    `INSERT INTO ${X} (${Object.keys(row).join(', ')})
     SELECT ${Object.values(row).join(', ')} FROM ${E} e
      WHERE e.offering_id = '${O2}'`,
  );
};

const records = (label: string): Step =>
  sql(
    label,
    `SELECT e.offering_id, x.reason FROM ${E} e
       LEFT JOIN ${X} x ON x.enrolment_id = e.id
      ORDER BY e.offering_id`,
  );

const BEFORE: Step[] = [
  sql('replica', 'SET session_replication_role = replica'),
  insert('tenant', 'tenants', { id: TENANT }),
  insert('foreign-tenant', 'tenants', { id: FOREIGN_TENANT }),
  ...[
    [SCHOOL, TENANT],
    [OTHER_SCHOOL, TENANT],
    [FOREIGN_SCHOOL, FOREIGN_TENANT],
  ].map(([id, tenant], i) =>
    insert(`school-${i}`, 'organizations', {
      id,
      tenant_id: tenant,
      type: 'school',
    }),
  ),
  insert('learner', 'students', { id: LEARNER, ...scope }),
  insert('peer', 'students', { id: PEER, ...scope }),
  insert('foreign-learner', 'students', {
    id: FOREIGN_LEARNER,
    tenant_id: FOREIGN_TENANT,
    organization_id: FOREIGN_SCHOOL,
  }),
  insert('year', 'academic_years', { id: YEAR, tenant_id: TENANT }),
  insert('course', 'courses', { id: COURSE, tenant_id: TENANT }),
  ...[
    [O1, TENANT, SCHOOL],
    [O2, TENANT, SCHOOL],
    [O3, TENANT, SCHOOL],
    [FOREIGN_OFFERING, FOREIGN_TENANT, FOREIGN_SCHOOL],
  ].map(([id, tenant, school], i) =>
    insert(`offering-${i}`, 'course_offerings', {
      id,
      tenant_id: tenant,
      organization_id: school,
      course_id: COURSE,
      academic_year_id: YEAR,
      semester: 1,
    }),
  ),
  sql('origin', 'SET session_replication_role = DEFAULT'),
  sql(
    'platform-default-grants',
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
     ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role`,
  ),
];

/** One dropped enrolment (O1) and one live one (O2), written as the backend role. */
const RECORDED: Step[] = [
  insert('aggregate', 'tertiary_registration_aggregates', {
    id: AGGREGATE,
    ...scope,
    student_id: LEARNER,
    academic_year_id: YEAR,
    semester: 1,
    intent_id: 'guards-intent',
    base_version: 0,
    created_by: ACTOR,
  }),
  sql('as-backend', 'SET ROLE service_role'),
  seat('seat-1', SEAT_1, O1),
  seat('seat-2', SEAT_2, O2),
  transition('drop', DROP, 'drop', O1),
  sql(
    'drop-seat',
    `UPDATE public.tertiary_course_reservations SET outcome = 'dropped' WHERE id = '${SEAT_1}'`,
  ),
  sql('as-owner', 'RESET ROLE'),
  records('recorded'),
];

const RULES: Step[] = [
  ...RECORDED,
  sql(
    'function-access',
    `SELECT p.proname, r.role FROM pg_proc p, unnest(ARRAY['anon', 'authenticated']) AS r(role)
      WHERE p.proname LIKE 'bp\\_course\\_enrolment\\_%' AND has_function_privilege(r.role, p.oid, 'EXECUTE')`,
  ),
  sql(
    'policies',
    `SELECT tablename::text, roles::text, cmd::text, qual, with_check FROM pg_policies
      WHERE tablename IN ('tertiary_course_enrolments', 'tertiary_course_enrolment_ends')
      ORDER BY tablename`,
  ),
  sql(
    'backend-privileges',
    `SELECT t.name AS table_name, p.name AS privilege
       FROM unnest(ARRAY['${E}', '${X}']) AS t(name),
            unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'])
              WITH ORDINALITY AS p(name, n)
      WHERE has_table_privilege('service_role', t.name, p.name)
      ORDER BY t.name, p.n`,
  ),
  seat('spare-seat', SPARE_SEAT, O3, { outcome: 'dropped' }),
  insert('side-aggregate', 'tertiary_registration_aggregates', {
    id: SIDE_AGGREGATE,
    ...scope,
    student_id: PEER,
    academic_year_id: YEAR,
    semester: 1,
    intent_id: 'guards-side-intent',
    base_version: 0,
    created_by: ACTOR,
  }),
  seat('second-spare-seat', SECOND_SPARE_SEAT, O3, {
    aggregate_id: SIDE_AGGREGATE,
    student_id: PEER,
    outcome: 'dropped',
  }),
  enrolment('second-for-a-seat', { reservation_id: `'${SEAT_1}'` }),
  enrolment('no-origin', { aggregate_id: 'NULL' }),
  enrolment('unknown-offering', { offering_id: `'${uid(6, 99)}'` }),
  // As the backend role, the one that writes these rows.
  sql('scope-as-backend', 'SET ROLE service_role'),
  enrolment('foreign-offering', { offering_id: `'${FOREIGN_OFFERING}'` }),
  enrolment('foreign-learner', {
    student_id: `'${FOREIGN_LEARNER}'`,
    reservation_id: `'${SECOND_SPARE_SEAT}'`,
  }),
  seat('foreign-offering-seat', uid(9, 8), FOREIGN_OFFERING, {
    aggregate_id: SIDE_AGGREGATE,
  }),
  seat('foreign-learner-seat', uid(9, 9), O1, {
    aggregate_id: SIDE_AGGREGATE,
    student_id: FOREIGN_LEARNER,
  }),
  sql('scope-as-owner', 'RESET ROLE'),
  transition('add', uid(11, 4), 'add', O2),
  records('after-add'),
  transition('peer-drop', PEER_DROP, 'drop', O3, { student_id: PEER }),
  transition('school-drop', SCHOOL_DROP, 'drop', O3, {
    organization_id: OTHER_SCHOOL,
  }),
  endOfSecond('unknown-reason', { reason: `'moved'` }),
  endOfSecond('wrong-school-end', { organization_id: `'${OTHER_SCHOOL}'` }),
  endOfSecond('unknown-transition', { transition_id: `'${uid(11, 99)}'` }),
  endOfSecond('peer-transition', { transition_id: `'${PEER_DROP}'` }),
  endOfSecond('school-transition', { transition_id: `'${SCHOOL_DROP}'` }),
  sql('as-backend-again', 'SET ROLE service_role'),
  sql(
    'nested-transition-delete',
    `CREATE TEMP TABLE guards_scratch (x int);
     CREATE FUNCTION pg_temp.guards_wipe() RETURNS trigger LANGUAGE plpgsql AS $f$
     BEGIN DELETE FROM ${T} WHERE id = '${DROP}'; RETURN NEW; END $f$;
     CREATE TRIGGER guards_wipe AFTER INSERT ON guards_scratch
       FOR EACH ROW EXECUTE FUNCTION pg_temp.guards_wipe();
     INSERT INTO guards_scratch VALUES (1);`,
  ),
  sql('as-owner-again', 'RESET ROLE'),
  records('after-nested-delete'),
  sql('truncate-seats', 'TRUNCATE public.tertiary_course_reservations CASCADE'),
  sql('truncate-transitions', `TRUNCATE ${T} CASCADE`),
  // Every row delete the parents allow still takes the records with it.
  sql(
    'seat-removed',
    `DELETE FROM public.tertiary_course_reservations WHERE id = '${SEAT_1}'`,
  ),
  records('after-seat-removed'),
  sql(
    'aggregate-removed',
    `DELETE FROM public.tertiary_registration_aggregates WHERE id = '${AGGREGATE}'`,
  ),
  records('after-aggregate-removed'),
];

/** Re-added keys fire last, so the end facts' own tenant cascade runs first. */
const readdTenantKey = (table: string): Step =>
  sql(
    `readd-${table}`,
    `ALTER TABLE public.${table} DROP CONSTRAINT ${table}_tenant_id_fkey;
     ALTER TABLE public.${table} ADD CONSTRAINT ${table}_tenant_id_fkey
       FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;`,
  );

const tenantRemoval = (reorder: boolean): Step[] => [
  ...RECORDED,
  // Unrelated to this requirement: it refuses a tenant delete on the base chain.
  sql(
    'set-aside',
    `DO $$ DECLARE c record; BEGIN
       FOR c IN SELECT conname, conrelid::regclass AS t FROM pg_constraint
                 WHERE contype = 'f' AND confrelid = 'public.tenants'::regclass
                   AND conrelid = 'public.finance_materialization_generations'::regclass
       LOOP EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', c.t, c.conname); END LOOP;
     END $$`,
  ),
  ...(reorder
    ? [readdTenantKey('students'), readdTenantKey('tertiary_course_enrolments')]
    : []),
  sql('tenant-removed', `DELETE FROM public.tenants WHERE id = '${TENANT}'`),
  records('after-tenant-removed'),
];

function replay(steps: Step[]) {
  return JSON.parse(
    execFileSync(
      process.execPath,
      [join(__dirname, 'course-enrolments-pglite-runner.mjs')],
      {
        input: JSON.stringify({
          migrationsDir: MIGRATIONS,
          migration: BLOCK[0],
          before: BEFORE,
          steps,
        }),
        cwd: resolve(__dirname, '../..'),
        maxBuffer: 32 * 1024 * 1024,
      },
    ).toString(),
  ) as { seeded: Result[]; applied: string | null; results: Result[] };
}

type Replay = ReturnType<typeof replay>;

const found = (out: Replay, label: string): Result => {
  const step = out.results.find((r) => r.label === label);
  if (!step) throw new Error(`no step ${label}`);
  return step;
};
const rows = (out: Replay, label: string) => {
  const step = found(out, label);
  if (step.error) throw new Error(`${label}: ${step.error}`);
  return step.rows;
};

const DROPPED_AND_LIVE = [
  { offering_id: O1, reason: 'dropped' },
  { offering_id: O2, reason: null },
];

describe('FR-020 the database rules of the course enrolment tables', () => {
  let rules: Replay;
  const tenants: Record<string, Replay> = {};
  const refusal = (label: string) => found(rules, label).error ?? '';

  beforeAll(() => {
    rules = replay(RULES);
    tenants.plain = replay(tenantRemoval(false));
    tenants.reordered = replay(tenantRemoval(true));
    for (const out of [rules, tenants.plain, tenants.reordered]) {
      expect(out.applied).toBeNull();
      expect(out.seeded.filter((r) => r.error)).toEqual([]);
      expect(rows(out, 'recorded')).toEqual(DROPPED_AND_LIVE);
    }
  });

  it('AC5 the client roles may run none of the trigger functions', () => {
    expect(rows(rules, 'function-access')).toEqual([]);
  });

  it('AC5 both tables deny the client roles every row by policy', () => {
    const denied = {
      roles: '{anon,authenticated}',
      cmd: 'ALL',
      qual: 'false',
      with_check: 'false',
    };
    expect(rows(rules, 'policies')).toEqual([
      { tablename: 'tertiary_course_enrolment_ends', ...denied },
      { tablename: 'tertiary_course_enrolments', ...denied },
    ]);
  });

  it('AC5 the backend role holds SELECT and INSERT and nothing else', () => {
    expect(rows(rules, 'backend-privileges')).toEqual(
      [X, E].flatMap((table_name) =>
        ['SELECT', 'INSERT'].map((privilege) => ({ table_name, privilege })),
      ),
    );
  });

  it.each([
    ['second-for-a-seat', /tertiary_course_enrolments_reservation_key/],
    ['no-origin', /tertiary_course_enrolments_origin_check/],
    ['unknown-offering', /tertiary_course_enrolments_offering_id_fkey/],
    ['unknown-reason', /tertiary_course_enrolment_ends_reason_check/],
    ['wrong-school-end', /tertiary_course_enrolment_ends_enrolment_fk/],
    ['unknown-transition', /tertiary_course_enrolment_ends_transition_fk/],
  ])('AC2 the %s row is refused', (label, reason) => {
    expect(refusal(label)).toMatch(reason);
  });

  it.each([
    'foreign-offering',
    'foreign-learner',
    'foreign-offering-seat',
    'foreign-learner-seat',
  ])('AC4 the %s row is refused: it names another tenant', (label) => {
    expect(refusal(label)).toMatch(/another tenant/);
  });

  it.each(['peer-transition', 'school-transition'])(
    'AC4 an end fact naming a %s is refused',
    (label) => {
      expect(refusal(label)).toMatch(/another school or learner/);
    },
  );

  it('AC2 an add transition ends nothing', () => {
    expect(found(rules, 'add').error).toBeUndefined();
    expect(rows(rules, 'after-add')).toEqual(DROPPED_AND_LIVE);
  });

  it('AC5 an ending transition is not deleted from inside another trigger either', () => {
    expect(refusal('nested-transition-delete')).toMatch(
      /stay while their enrolment remains/,
    );
    expect(rows(rules, 'after-nested-delete')).toEqual(DROPPED_AND_LIVE);
  });

  it.each(['truncate-seats', 'truncate-transitions'])(
    'AC5 %s with CASCADE reaches the records and is refused',
    (label) => {
      expect(refusal(label)).toMatch(/append-only/);
    },
  );

  it('AC5 removing a seat or its aggregate still takes the records, ended or not', () => {
    expect(found(rules, 'seat-removed').error).toBeUndefined();
    expect(rows(rules, 'after-seat-removed')).toEqual([
      { offering_id: O2, reason: null },
    ]);
    expect(found(rules, 'aggregate-removed').error).toBeUndefined();
    expect(rows(rules, 'after-aggregate-removed')).toEqual([]);
  });

  it.each(['plain', 'reordered'])(
    'AC5 removing a tenant still takes the records (%s cascade order)',
    (order) => {
      expect(found(tenants[order], 'tenant-removed').error).toBeUndefined();
      expect(rows(tenants[order], 'after-tenant-removed')).toEqual([]);
    },
  );

  it('AC5 no file of the block changes or copies an existing registration', () => {
    const existing =
      '(public\\.)?(course_enrollments|tertiary_course_reservations|tertiary_registration_[a-z_]+)';
    for (const name of BLOCK) {
      const text = readFileSync(join(MIGRATIONS, name), 'utf8')
        .replace(/--.*$/gm, '')
        .toLowerCase();
      expect(text).not.toMatch(
        new RegExp(
          `(update|insert into|delete from|truncate|alter table)\\s+${existing}`,
        ),
      );
    }
  });
});
