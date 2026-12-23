import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { asPrisma, type Row } from '../common/testing/in-memory-where';
import { TertiaryMemoryDb } from '../common/testing/tertiary-memory-prisma';
import { UniversityTertiaryRegistrationService } from '../university/university-registration-commit.service';

/**
 * FR-020 (feature 89), database half: every committed migration is replayed into
 * an in-process PostgreSQL, rows that already exist are seeded, then the course
 * enrolment migration is applied. The rows the real registration commit writes
 * are handed to that database, so the chain registration -> seat -> enrolment is
 * proven with the fields the service actually sends. Runs on the host (gate
 * [84]) because it reads supabase/ and scripts/.
 */

jest.setTimeout(600_000);

const MIGRATIONS = resolve(__dirname, '../../../supabase/migrations');
const MIGRATION = readdirSync(MIGRATIONS).find((name) =>
  /^202612230160\d\d_tertiary_course_enrolments\.sql$/.test(name),
);

const uid = (kind: number, n: number) =>
  `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;

const TENANT = uid(1, 1);
const OTHER_TENANT = uid(1, 2);
const ORG = uid(2, 1);
const OTHER_ORG = uid(2, 2);
const STUDENT = uid(3, 1); // registers through the journey
const OLD_STUDENT = uid(3, 2); // registered before the migration
const PLANT_STUDENT = uid(3, 3); // predicate proofs
const OTHER_STUDENT = uid(3, 4);
const LEAVER = uid(3, 5); // hard-deleted at the end
const YEAR = uid(4, 1);
const COURSE = uid(5, 1);
const O1 = uid(6, 1);
const O2 = uid(6, 2);
const O3 = uid(6, 3);
const O4 = uid(6, 4);
const ACTOR = uid(7, 1);
const OLD_AGGREGATE = uid(8, 1);
const OLD_SEAT = uid(9, 1);
const SECTION = uid(10, 1);

type Step = {
  label: string;
  sql?: string;
  values?: unknown[];
  insert?: string;
  row?: Row;
  fill?: boolean;
};
type Result = { label: string; rows: Row[]; error?: string };

const aggregateRow = (id: string, student: string, intent: string): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: ORG,
  student_id: student,
  academic_year_id: YEAR,
  semester: 1,
  intent_id: intent,
  base_version: 0,
  created_by: ACTOR,
});

const seat = (row: Row): Step['row'] => ({
  tenant_id: TENANT,
  organization_id: ORG,
  outcome: 'reserved',
  ...row,
});

const insert = (label: string, table: string, row: Row, fill = true): Step => ({
  label,
  insert: table,
  row,
  fill,
});

/** An applied transition as the registration service writes it. */
function transition(
  label: string,
  kind: string,
  student: string,
  offering: string,
  extra: Row = {},
): Step {
  return insert(label, 'tertiary_registration_transitions', {
    id: uid(11, ++transitions),
    tenant_id: TENANT,
    organization_id: ORG,
    student_id: student,
    academic_year_id: YEAR,
    semester: 1,
    kind,
    intent_id: `transition-${transitions}`,
    transition_id: `transition-${transitions}`,
    offering_id: offering,
    from_version: transitions,
    to_version: transitions + 1,
    actor_id: ACTOR,
    ...extra,
  });
}
let transitions = 0;
const transitionRow = (step: Step) => String((step.row as Row).id);

const release = (
  label: string,
  student: string,
  offering: string,
  outcome: 'dropped' | 'withdrawn' = 'dropped',
): Step => ({
  label,
  sql: `UPDATE public.tertiary_course_reservations SET outcome = $1
         WHERE student_id = $2 AND offering_id = $3 AND outcome = 'reserved'`,
  values: [outcome, student, offering],
});

const enrolments = (label: string, student: string): Step => ({
  label,
  sql: `SELECT e.id, e.tenant_id, e.organization_id, e.student_id, e.offering_id,
               e.reservation_id, e.aggregate_id, e.transition_id,
               x.reason, x.transition_id AS ended_by_transition, x.ended_by
          FROM public.tertiary_course_enrolments e
          LEFT JOIN public.tertiary_course_enrolment_ends x ON x.enrolment_id = e.id
         WHERE e.student_id = $1
         ORDER BY e.offering_id, e.enrolled_at, e.id`,
  values: [student],
});

const LEGACY = (label: string): Step => ({
  label,
  sql: `SELECT 'seat' AS kind, to_jsonb(r) AS row FROM public.tertiary_course_reservations r WHERE r.id = '${OLD_SEAT}'
        UNION ALL
        SELECT 'section', to_jsonb(c) FROM public.course_enrollments c WHERE c.student_id = '${OLD_STUDENT}'`,
});

/** Parents and the rows that already exist, inserted before the migration. */
const BEFORE: Step[] = [
  { label: 'replica', sql: 'SET session_replication_role = replica' },
  insert('tenant', 'tenants', { id: TENANT }),
  insert('other-tenant', 'tenants', { id: OTHER_TENANT }),
  insert('org', 'organizations', {
    id: ORG,
    tenant_id: TENANT,
    type: 'school',
  }),
  insert('other-org', 'organizations', {
    id: OTHER_ORG,
    tenant_id: TENANT,
    type: 'school',
  }),
  ...[STUDENT, OLD_STUDENT, PLANT_STUDENT, OTHER_STUDENT, LEAVER].map((id, i) =>
    insert(`student-${i}`, 'students', {
      id,
      tenant_id: TENANT,
      organization_id: ORG,
    }),
  ),
  insert('year', 'academic_years', { id: YEAR, tenant_id: TENANT }),
  insert('course', 'courses', { id: COURSE, tenant_id: TENANT }),
  ...[O1, O2, O3, O4].map((id, i) =>
    insert(`offering-${i}`, 'course_offerings', {
      id,
      tenant_id: TENANT,
      organization_id: ORG,
      course_id: COURSE,
      academic_year_id: YEAR,
      semester: 1,
    }),
  ),
  insert(
    'old-aggregate',
    'tertiary_registration_aggregates',
    aggregateRow(OLD_AGGREGATE, OLD_STUDENT, 'old-intent'),
  ),
  insert(
    'old-seat',
    'tertiary_course_reservations',
    seat({
      id: OLD_SEAT,
      aggregate_id: OLD_AGGREGATE,
      offering_id: O1,
      student_id: OLD_STUDENT,
    }) as Row,
  ),
  insert('old-section-registration', 'course_enrollments', {
    tenant_id: TENANT,
    section_id: SECTION,
    student_id: OLD_STUDENT,
  }),
  { label: 'origin', sql: 'SET session_replication_role = DEFAULT' },
  // The hosted platform grants client roles new public tables by default. Restore
  // that here, so the migration's own REVOKE is what closes its tables.
  {
    label: 'platform-default-grants',
    sql: `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role`,
  },
  LEGACY('legacy-before'),
];

/** The registration commit service over the in-memory double; returns what it wrote. */
async function commitThroughTheJourney() {
  const memory = new TertiaryMemoryDb();
  for (const id of [O1, O2]) {
    memory.seed('course_offerings', {
      id,
      tenant_id: TENANT,
      organization_id: ORG,
      academic_year_id: YEAR,
      semester: 1,
      is_active: true,
      max_enrollment: 30,
    });
  }
  const reservations = memory.delegate('tertiary_course_reservations');
  const client: object = new Proxy(memory.prisma(), {
    get: (base, name: string): unknown => {
      if (name === '$transaction')
        return (run: (tx: object) => unknown) => run(client);
      if (name === '$queryRaw' || name === '$executeRaw')
        return () => Promise.resolve([]);
      if (name === 'tertiary_course_reservations')
        return { ...reservations, groupBy: () => Promise.resolve([]) };
      return Reflect.get(base, name) as unknown;
    },
  });
  const service = new UniversityTertiaryRegistrationService(asPrisma(client));
  const context = {
    tenantId: TENANT,
    userId: ACTOR,
    roleRows: [],
    organizationScope: { tenantWide: false, organizationIds: [ORG] },
  };
  const dto = {
    student_id: STUDENT,
    academic_year_id: YEAR,
    semester: 1,
    offering_ids: [O1, O2],
    intent_id: 'intent-journey',
    base_version: 0,
    all_or_none: true,
  };
  const first = await service.commit(context, dto);
  const written = memory
    .rows('tertiary_course_reservations')
    .map((r) => ({ ...r }));
  const replay = await service.commit(context, dto);
  return {
    first,
    replay,
    written,
    afterReplay: memory.rows('tertiary_course_reservations').length,
    aggregate: memory.rows('tertiary_registration_aggregates')[0],
  };
}

describe('FR-020 course enrolments on the replayed migration chain', () => {
  let journey: Awaited<ReturnType<typeof commitThroughTheJourney>>;
  let out: {
    replayed: number;
    failures: { file: string }[];
    seeded: Result[];
    applied: string | null;
    results: Result[];
  };
  const rows = (label: string): Row[] => {
    const found = [...out.seeded, ...out.results].find(
      (r) => r.label === label,
    );
    if (!found) throw new Error(`no step ${label}`);
    if (found.error) throw new Error(`${label}: ${found.error}`);
    return found.rows;
  };
  const refusal = (label: string): string =>
    out.results.find((r) => r.label === label)?.error ?? '';

  const steps: Step[] = [];
  const marks: Record<string, string> = {};
  const released = (name: string, step: Step) => {
    marks[name] = transitionRow(step);
    return step;
  };

  beforeAll(async () => {
    expect(MIGRATION).toBeDefined();
    journey = await commitThroughTheJourney();
    const { created_at: _created, ...aggregate } = journey.aggregate;
    steps.push(
      LEGACY('legacy-after-migration'),
      enrolments('old-after-migration', OLD_STUDENT),
      // The rows the service wrote, exactly as it wrote them.
      insert(
        'journey-aggregate',
        'tertiary_registration_aggregates',
        aggregate,
        false,
      ),
      ...journey.written.map((row, i) => {
        const { created_at: _at, ...values } = row;
        return insert(
          `journey-seat-${i}`,
          'tertiary_course_reservations',
          values,
          false,
        );
      }),
      enrolments('after-commit', STUDENT),
      {
        label: 'rolled-back',
        sql: `BEGIN;
              INSERT INTO public.tertiary_course_reservations
                (tenant_id, organization_id, aggregate_id, offering_id, student_id)
              VALUES ('${TENANT}', '${ORG}', '${String(journey.aggregate.id)}', '${O3}', '${STUDENT}');
              ROLLBACK;`,
      },
      enrolments('after-rollback', STUDENT),
    );
    const drop = released('drop', transition('drop', 'drop', STUDENT, O1));
    const withdraw = released(
      'withdraw',
      transition('withdraw', 'withdraw', STUDENT, O2),
    );
    const add = released('add', transition('add', 'add', STUDENT, O1));
    steps.push(
      drop,
      release('drop-seat', STUDENT, O1),
      withdraw,
      release('withdraw-seat', STUDENT, O2, 'withdrawn'),
      add,
      insert('add-seat', 'tertiary_course_reservations', {
        ...seat({
          transition_id: transitionRow(add),
          offering_id: O1,
          student_id: STUDENT,
        }),
      }),
      enrolments('after-add', STUDENT),
    );
    const swap = released(
      'swap',
      transition('swap', 'swap', STUDENT, O1, { target_offering_id: O3 }),
    );
    const correct = released(
      'correct',
      transition('correct', 'correct', STUDENT, O3, { target_offering_id: O4 }),
    );
    steps.push(
      swap,
      release('swap-seat', STUDENT, O1),
      insert('swap-target', 'tertiary_course_reservations', {
        ...seat({
          transition_id: transitionRow(swap),
          offering_id: O3,
          student_id: STUDENT,
        }),
      }),
      correct,
      release('correct-seat', STUDENT, O3),
      insert('correct-target', 'tertiary_course_reservations', {
        ...seat({
          transition_id: transitionRow(correct),
          offering_id: O4,
          student_id: STUDENT,
        }),
      }),
      enrolments('after-correct', STUDENT),
      transition('old-drop', 'drop', OLD_STUDENT, O1),
      release('old-drop-seat', OLD_STUDENT, O1),
      enrolments('old-after-drop', OLD_STUDENT),
    );

    // Predicate proofs: rows of another institution that share every column but one.
    steps.push(
      insert('plant-aggregate', 'tertiary_registration_aggregates', {
        ...aggregateRow(uid(8, 2), PLANT_STUDENT, 'plant-intent'),
      }),
      insert('plant-seat-1', 'tertiary_course_reservations', {
        ...seat({
          aggregate_id: uid(8, 2),
          offering_id: O1,
          student_id: PLANT_STUDENT,
        }),
      }),
      { label: 'plant-replica', sql: 'SET session_replication_role = replica' },
      ...(
        [
          ['tenant', { tenant_id: OTHER_TENANT }],
          ['school', { organization_id: OTHER_ORG }],
          ['learner', { student_id: OTHER_STUDENT }],
          ['offering', { offering_id: O2 }],
        ] as const
      ).map(([name, differs], i) =>
        insert(`plant-${name}`, 'tertiary_course_enrolments', {
          id: uid(12, i + 1),
          tenant_id: TENANT,
          organization_id: ORG,
          student_id: PLANT_STUDENT,
          offering_id: O1,
          reservation_id: uid(13, i + 1),
          aggregate_id: uid(8, 2),
          ...differs,
        }),
      ),
      { label: 'plant-origin', sql: 'SET session_replication_role = DEFAULT' },
      transition('plant-release', 'drop', PLANT_STUDENT, O1),
      release('plant-release-seat', PLANT_STUDENT, O1),
      {
        label: 'plant-ends',
        sql: `SELECT e.id FROM public.tertiary_course_enrolment_ends x
                JOIN public.tertiary_course_enrolments e ON e.id = x.enrolment_id
               WHERE e.id::text LIKE '00000012-%' OR e.student_id = $1`,
        values: [PLANT_STUDENT],
      },
    );
    // A foreign end fact naming an own enrolment must not count as its end.
    for (const [name, offering, differs, n] of [
      ['end-tenant', O2, { tenant_id: OTHER_TENANT }, 1],
      ['end-school', O3, { organization_id: OTHER_ORG }, 2],
    ] as const) {
      steps.push(
        insert(`${name}-seat`, 'tertiary_course_reservations', {
          ...seat({
            aggregate_id: uid(8, 2),
            offering_id: offering,
            student_id: PLANT_STUDENT,
          }),
        }),
        {
          label: `${name}-replica`,
          sql: 'SET session_replication_role = replica',
        },
        {
          label: `${name}-plant`,
          sql: `INSERT INTO public.tertiary_course_enrolment_ends
                  (tenant_id, organization_id, enrolment_id, transition_id, reason, ended_by)
                SELECT $1, $2, id, $3, 'dropped', $4 FROM public.tertiary_course_enrolments
                 WHERE student_id = $5 AND offering_id = $6 AND tenant_id = $7 AND organization_id = $8`,
          values: [
            'tenant_id' in differs ? differs.tenant_id : TENANT,
            'organization_id' in differs ? differs.organization_id : ORG,
            uid(14, n),
            ACTOR,
            PLANT_STUDENT,
            offering,
            TENANT,
            ORG,
          ],
        },
        {
          label: `${name}-origin`,
          sql: 'SET session_replication_role = DEFAULT',
        },
        transition(`${name}-release`, 'drop', PLANT_STUDENT, offering),
      );
    }
    for (const table of [
      'tertiary_course_enrolments',
      'tertiary_course_enrolment_ends',
    ]) {
      steps.push(
        {
          label: `${table}-update`,
          sql: `UPDATE public.${table} SET tenant_id = tenant_id`,
        },
        { label: `${table}-delete`, sql: `DELETE FROM public.${table}` },
        { label: `${table}-truncate`, sql: `TRUNCATE public.${table} CASCADE` },
        {
          label: `${table}-access`,
          sql: `SELECT c.relrowsecurity AS rls,
                  has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') AS anon,
                  has_table_privilege('authenticated', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') AS authenticated
                FROM pg_class c WHERE c.oid = 'public.${table}'::regclass`,
        },
      );
    }
    // The backend's own role writes the seat and the transition; then the
    // learner is removed, which takes the seat and its enrolment records.
    steps.push(
      insert(
        'leaver-aggregate',
        'tertiary_registration_aggregates',
        aggregateRow(uid(8, 3), LEAVER, 'leaver-intent'),
      ),
      { label: 'as-backend', sql: 'SET ROLE service_role' },
      insert('leaver-seat', 'tertiary_course_reservations', {
        ...seat({
          aggregate_id: uid(8, 3),
          offering_id: O1,
          student_id: LEAVER,
        }),
      }),
      transition('leaver-drop', 'drop', LEAVER, O1),
      release('leaver-drop-seat', LEAVER, O1),
      enrolments('leaver-recorded', LEAVER),
      { label: 'as-owner', sql: 'RESET ROLE' },
      insert('second-seat', 'tertiary_course_reservations', {
        ...seat({
          aggregate_id: uid(8, 3),
          offering_id: O2,
          student_id: LEAVER,
        }),
      }),
      {
        label: 'seat-removed',
        sql: 'DELETE FROM public.tertiary_course_reservations WHERE student_id = $1 AND offering_id = $2',
        values: [LEAVER, O2],
      },
      enrolments('after-seat-removed', LEAVER),
      {
        label: 'leaver-removed',
        sql: 'DELETE FROM public.students WHERE id = $1',
        values: [LEAVER],
      },
      enrolments('leaver-gone', LEAVER),
    );

    out = JSON.parse(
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
    ) as typeof out;
  });

  it('AC5 the migration applies on the replayed chain and every row already there is unchanged', () => {
    expect(out.replayed).toBeGreaterThan(100);
    expect(out.failures.filter((f) => /tertiary/.test(f.file))).toEqual([]);
    expect(out.seeded.filter((r) => r.error)).toEqual([]);
    expect(out.applied).toBeNull();
    expect(rows('legacy-before')).toHaveLength(2);
    expect(rows('legacy-after-migration')).toEqual(rows('legacy-before'));
    expect(rows('old-after-migration')).toEqual([]);
  });

  it('AC5 the migration carries no statement that changes or copies an existing registration', () => {
    const sql = readFileSync(join(MIGRATIONS, MIGRATION as string), 'utf8')
      .replace(/--.*$/gm, '')
      .toLowerCase();
    const existing =
      '(public\\.)?(course_enrollments|tertiary_course_reservations|tertiary_registration_[a-z_]+)';
    expect(sql).not.toMatch(
      new RegExp(`(update|delete from|truncate|alter table)\\s+${existing}`),
    );
    expect(sql).not.toMatch(new RegExp(`(from|join)\\s+${existing}`));
  });

  it('AC2 each seat the registration commit writes has exactly one enrolment, and a replay writes none', () => {
    expect(journey.first.status).toBe('committed');
    expect(journey.replay.status).toBe('replayed');
    expect(journey.written).toHaveLength(2);
    expect(journey.afterReplay).toBe(2);
    expect(rows('after-commit')).toEqual(
      [O1, O2].map((offering) =>
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          student_id: STUDENT,
          offering_id: offering,
          aggregate_id: journey.aggregate.id,
          transition_id: null,
          reason: null,
        }),
      ),
    );
  });

  it('AC2 a rolled back registration writes no enrolment', () => {
    expect(rows('rolled-back')).toBeDefined();
    expect(rows('after-commit')).toHaveLength(2);
    expect(rows('after-rollback')).toEqual(rows('after-commit'));
  });

  const summary = (label: string) =>
    rows(label).map((r) => [r.offering_id, r.reason, r.ended_by_transition]);

  it('AC2 drop and withdraw end the enrolment with their transition and actor; add starts a new one', () => {
    expect(summary('after-add')).toEqual([
      [O1, 'dropped', marks.drop],
      [O1, null, null],
      [O2, 'withdrawn', marks.withdraw],
    ]);
    expect(rows('after-add')[1].transition_id).toBe(marks.add);
    expect(rows('after-add')[0].ended_by).toBe(ACTOR);
  });

  it('AC2 swap and correct end the released offering and start the target', () => {
    expect(summary('after-correct')).toEqual([
      [O1, 'dropped', marks.drop],
      [O1, 'dropped', marks.swap],
      [O2, 'withdrawn', marks.withdraw],
      [O3, 'dropped', marks.correct],
      [O4, null, null],
    ]);
  });

  it('AC5 releasing a seat reserved before the migration writes no enrolment and no end', () => {
    expect(rows('old-drop')).toBeDefined();
    expect(rows('old-drop-seat')).toBeDefined();
    expect(rows('old-after-drop')).toEqual([]);
  });

  it('AC4 a release ends only the enrolment of that tenant, school, learner and offering', () => {
    const own = out.results.find((r) => r.label === 'plant-release');
    expect(own?.error).toBeUndefined();
    expect(rows('plant-ends')).toHaveLength(1);
    expect(String(rows('plant-ends')[0].id)).not.toMatch(/^00000012-/);
  });

  it('AC4 an end fact of another tenant or school is never taken for the own end', () => {
    for (const name of ['end-tenant', 'end-school']) {
      expect(rows(`${name}-plant`)).toBeDefined();
      expect(refusal(`${name}-release`)).toMatch(
        /enrolment_ends_enrolment_key/,
      );
    }
  });

  it('AC5 both tables are append-only, row secured and closed to the client roles', () => {
    for (const table of [
      'tertiary_course_enrolments',
      'tertiary_course_enrolment_ends',
    ]) {
      for (const verb of ['update', 'delete', 'truncate'])
        expect(refusal(`${table}-${verb}`)).toMatch(/append-only/);
      expect(rows(`${table}-access`)).toEqual([
        { rls: true, anon: false, authenticated: false },
      ]);
    }
  });

  it('AC2 the backend role starts and ends an enrolment', () => {
    expect(rows('leaver-recorded')).toEqual([
      expect.objectContaining({ offering_id: O1, reason: 'dropped' }),
    ]);
  });

  it('AC5 removing a seat or a learner still takes its enrolment records', () => {
    expect(rows('seat-removed')).toEqual([]);
    expect(rows('after-seat-removed')).toEqual(rows('leaver-recorded'));
    expect(rows('leaver-removed')).toEqual([]);
    expect(rows('leaver-gone')).toEqual([]);
  });
});
