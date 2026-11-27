import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';

// Kept as an export so existing callers keep their import path.
export { assertSafeIdentifier };

// justified: every `total`/`count` in this file is a ROW COUNT (an integer
// number of dependent records), not a monetary amount. No money crosses this
// module, so the Decimal-for-money invariant does not apply.

/**
 * LIVE ON DELETE CASCADE children of the academic parent tables.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * `terms`, `subjects`, `courses`, `programs`, `grade_levels`,
 * `academic_years` and `departments` are all HARD deleted (none of them has a
 * `deleted_at` column on the delete path), so every `ON DELETE CASCADE` child
 * is erased by PostgreSQL with no error, no audit row and no recovery path.
 *
 * Every guard written for these parents so far counted children through Prisma
 * delegates (`tx.<table>.count()`), and that mechanism is structurally wrong
 * here for two independent reasons:
 *
 *   1. A delegate exists only for a table that has a model in schema.prisma.
 *      schema.prisma is the DESIRED schema — 42 migrations are unapplied, the
 *      applied ledger stops at 20260726140338 — while the cascade that runs in
 *      production is the LIVE one. FOURTEEN of the cascade children enumerated
 *      below have NO Prisma model at all (`hasPrismaModel: false`), so NO
 *      `tx.<table>.count()` can ever see them. `student_report_cards` and
 *      `term_grade_summaries` — the graded record itself — are two of them.
 *   2. A hand-written list drifts. It has drifted five times in this campaign:
 *      `deleteTermSafely` counted 3 of the 7 live cascade children of `terms`
 *      (and one of the 3, `student_enrollments`, is NO ACTION and was already
 *      refused by PostgreSQL), and `deleteGradeLevelSafely` was a complete
 *      inversion — it counted only the two RESTRICT children and none of its
 *      three real CASCADE children.
 *
 * So the list below is DERIVED from the live DDL, and
 * `live-cascade-children.helper.spec.ts` re-derives it from the DDL at test
 * time and fails when the DDL grows a cascade this map does not know.
 *
 * WHAT "LIVE" MEANS HERE
 * ----------------------
 * The live contract is `supabase/migrations/20260117000000_baseline.sql`
 * (mirrored byte-for-byte for the `public` schema in
 * `backend/prisma/migrations/0_baseline/migration.sql`) plus the migrations up
 * to and including 20260726140338. Reading a foreign key NAME out of a file is
 * NOT reading its ON DELETE value — that exact confusion is what opened the
 * last hole — so every entry below comes from the parsed
 * `... ON DELETE CASCADE ...` clause, not from a grep for the constraint name.
 *
 * ONLY `CASCADE` IS LISTED
 * ------------------------
 * `RESTRICT` / `NO ACTION` children are already refused by PostgreSQL: the
 * DELETE raises a foreign-key violation and nothing is lost. Counting them
 * would only block deletes that are safe (which is exactly what
 * `deleteGradeLevelSafely` did). `SET NULL` children survive the delete
 * detached, which is a different problem with a different remedy and is
 * deliberately out of scope for this map.
 *
 * DIRECT CHILDREN ARE ENOUGH
 * --------------------------
 * The map holds DIRECT children only. That is sufficient to block: PostgreSQL
 * cannot reach a grandchild except by first deleting a direct child row, so
 * whenever a grandchild would be erased its direct parent row exists and is
 * counted. Counting direct children therefore blocks every deeper level too,
 * and — unlike a transitive closure — every entry is countable by the parent's
 * own id.
 */

/** One live `ON DELETE CASCADE` foreign key pointing at an academic parent. */
export interface LiveCascadeChild {
  /** Child table in the `public` schema. */
  readonly table: string;
  /** Column on the child that references the parent. */
  readonly fkColumn: string;
  /**
   * True when the child table has a `tenant_id` column, i.e. when the count
   * can be tenant-qualified at all. Declaring `true` for a table that has no
   * such column makes the count query fail (and this guard refuse EVERY
   * delete), so the spec asserts the DDL backs up every `true`.
   */
  readonly hasTenantId: boolean;
  /**
   * True when schema.prisma models this table, i.e. when a `tx.<table>` count
   * delegate exists. `false` is the whole point of this file: those tables are
   * invisible to a delegate-based guard and were being cascade-erased.
   */
  readonly hasPrismaModel: boolean;
  /** Why this entry deserves a second look. */
  readonly note?: string;
}

/**
 * The parent column each cascade is keyed on. Every academic parent is
 * referenced by its `id`; the count function refuses any other column rather
 * than silently counting on a column the foreign keys do not use.
 */
export const LIVE_CASCADE_PARENT_COLUMN: Readonly<Record<string, string>> = {
  academic_years: 'id',
  courses: 'id',
  departments: 'id',
  grade_levels: 'id',
  programs: 'id',
  subjects: 'id',
  terms: 'id',
};

/**
 * Parent table -> every child the LIVE DDL erases when the parent row is
 * deleted.
 *
 * Inbound foreign keys per parent in the live DDL, by delete rule:
 *
 *   terms          17 FKs =  7 CASCADE,  1 SET NULL,  9 NO ACTION
 *   subjects       21 FKs = 14 CASCADE,  3 SET NULL,  4 NO ACTION
 *   courses        10 FKs =  9 CASCADE,  1 SET NULL
 *   programs        5 FKs =  4 CASCADE,  1 SET NULL
 *   grade_levels    8 FKs =  3 CASCADE,  1 SET NULL,  2 RESTRICT, 2 NO ACTION
 *   academic_years 41 FKs = 23 CASCADE,  1 SET NULL, 17 NO ACTION
 *   departments     3 FKs =  3 CASCADE
 */
export const LIVE_CASCADE_CHILDREN: Readonly<
  Record<string, readonly LiveCascadeChild[]>
> = {
  /**
   * `deleteTermSafely` counted grades / student_enrollments / invoices. Only
   * two of those are cascade children at all; `student_enrollments.term_id` is
   * NO ACTION and PostgreSQL already refuses it. The four it never counted —
   * assessments, exam_sessions, student_report_cards, term_grade_summaries,
   * timetables — were erased while the API returned success, and two of them
   * ARE the graded record.
   */
  terms: [
    {
      table: 'assessments',
      fkColumn: 'term_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'exam_sessions',
      fkColumn: 'term_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'grades',
      fkColumn: 'term_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'invoices',
      fkColumn: 'term_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'student_report_cards',
      fkColumn: 'term_id',
      hasTenantId: true,
      hasPrismaModel: false,
      note: 'THE GRADED RECORD. No Prisma model, so no delegate count could ever see it.',
    },
    {
      table: 'term_grade_summaries',
      fkColumn: 'term_id',
      hasTenantId: true,
      hasPrismaModel: false,
      note: 'THE GRADED RECORD. No Prisma model, so no delegate count could ever see it.',
    },
    {
      table: 'timetables',
      fkColumn: 'term_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
  ],

  subjects: [
    {
      table: 'class_subject_teachers',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: false,
    },
    {
      table: 'class_subjects',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'course_materials',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'discussion_forums',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: false,
      note: 'Written through raw SQL by LmsForumsService; cascades on into forum_topics/forum_posts.',
    },
    {
      table: 'exam_timetable_entries',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'grades',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'lms_assignments',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'online_quizzes',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: false,
    },
    {
      table: 'practical_assessments',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: false,
    },
    {
      table: 'staff_class_assignments',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: false,
    },
    {
      table: 'staff_subject_assignments',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'subject_assignments',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'term_grade_summaries',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: false,
      note: 'THE GRADED RECORD, reachable from subjects as well as from terms.',
    },
    {
      table: 'timetable_entries',
      fkColumn: 'subject_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
  ],

  courses: [
    {
      table: 'course_materials',
      fkColumn: 'course_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'course_offerings',
      fkColumn: 'course_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'course_prerequisites',
      fkColumn: 'course_id',
      hasTenantId: true,
      hasPrismaModel: false,
      note: 'Applied migration 20260321000002_add_tenant_id_to_fk_tables.sql adds tenant_id (unqualified DDL, so the Prisma baseline never picked it up); confirmed present in the live database.',
    },
    {
      table: 'course_prerequisites',
      fkColumn: 'prerequisite_course_id',
      hasTenantId: true,
      hasPrismaModel: false,
      note: 'Applied migration 20260321000002_add_tenant_id_to_fk_tables.sql adds tenant_id (unqualified DDL, so the Prisma baseline never picked it up); confirmed present in the live database.',
    },
    {
      table: 'discussion_forums',
      fkColumn: 'course_id',
      hasTenantId: true,
      hasPrismaModel: false,
    },
    {
      table: 'exam_timetable_slots',
      fkColumn: 'course_id',
      hasTenantId: true,
      hasPrismaModel: true,
      note: 'NOT in the baseline. Added by the APPLIED migration 20260610190200_wave_d_university.sql:245 — `course_id uuid REFERENCES public.courses(id) ON DELETE CASCADE`.',
    },
    {
      table: 'lms_assignments',
      fkColumn: 'course_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'program_courses',
      fkColumn: 'course_id',
      hasTenantId: true,
      hasPrismaModel: true,
      note: 'Applied migration 20260321000002_add_tenant_id_to_fk_tables.sql adds tenant_id (unqualified DDL, so the Prisma baseline never picked it up); confirmed present in the live database.',
    },
    {
      table: 'student_course_enrollments',
      fkColumn: 'course_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
  ],

  programs: [
    {
      table: 'competency_units',
      fkColumn: 'program_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'program_courses',
      fkColumn: 'program_id',
      hasTenantId: true,
      hasPrismaModel: true,
      note: 'Applied migration 20260321000002_add_tenant_id_to_fk_tables.sql adds tenant_id (unqualified DDL, so the Prisma baseline never picked it up); confirmed present in the live database.',
    },
    {
      table: 'program_credit_requirements',
      fkColumn: 'program_id',
      hasTenantId: true,
      hasPrismaModel: false,
    },
    {
      table: 'student_program_enrollments',
      fkColumn: 'program_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
  ],

  /**
   * `deleteGradeLevelSafely` counted `student_enrollments` and `classes`, which
   * are the two RESTRICT children — PostgreSQL already refuses those, so the
   * guard only ever blocked deletes that were safe. It counted NONE of the
   * three tables below, all of which the cascade really does erase.
   */
  grade_levels: [
    {
      table: 'exam_timetable_entries',
      fkColumn: 'grade_level_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'fee_policy_versions',
      fkColumn: 'cohort_grade_level_id',
      hasTenantId: true,
      hasPrismaModel: true,
      note: 'Composite FK (cohort_grade_level_id, tenant_id) ON DELETE CASCADE from migration 20261107120320, which the applied-ledger drift spec does not replay. Draft AND published rows are counted: a published row would otherwise fail the delete with the raw immutability trigger error, and a draft row would be erased silently.',
    },
    {
      table: 'fee_structures',
      fkColumn: 'grade_level_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'form_streams',
      fkColumn: 'grade_level_id',
      hasTenantId: true,
      hasPrismaModel: false,
    },
  ],

  academic_years: [
    {
      table: 'activity_participation',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'bed_allocations',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'class_sections',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'classes',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'club_memberships',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'course_offerings',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'exam_sessions',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'fee_structures',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'form_streams',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: false,
    },
    {
      table: 'invoices',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'scholarships',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: false,
    },
    {
      table: 'semesters',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'student_enrollments',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
      note: 'CASCADE from academic_years, even though student_enrollments.term_id and .grade_level_id are NO ACTION/RESTRICT — the rule is per foreign key, not per table.',
    },
    {
      table: 'student_house_assignments',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'student_pathway_selections',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'student_prefects',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: false,
    },
    {
      table: 'student_scholarships',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: false,
      note: 'Applied migration 20260321000002_add_tenant_id_to_fk_tables.sql adds tenant_id (unqualified DDL, so the Prisma baseline never picked it up); confirmed present in the live database.',
    },
    {
      table: 'student_subject_combinations',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'subject_assignments',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'terms',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
      note: 'Deleting a year erases its terms, and each term then cascades on into student_report_cards / term_grade_summaries.',
    },
    {
      table: 'timetables',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'transcripts',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: false,
    },
    {
      table: 'transport_assignments',
      fkColumn: 'academic_year_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
  ],

  departments: [
    {
      table: 'department_delegations',
      fkColumn: 'department_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'hod_assignments',
      fkColumn: 'department_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
    {
      table: 'staff_departments',
      fkColumn: 'department_id',
      hasTenantId: true,
      hasPrismaModel: true,
    },
  ],
};

/** Parents this helper can guard. */
export const LIVE_CASCADE_PARENTS: readonly string[] = Object.keys(
  LIVE_CASCADE_CHILDREN,
);

/** A counted child, with the numbers the caller needs to explain a refusal. */
export interface LiveCascadeChildCount extends LiveCascadeChild {
  /**
   * Rows the cascade would erase, ACROSS TENANTS. This is the number the
   * blocking decision uses: Prisma connects as service_role and bypasses RLS,
   * so a row belonging to another tenant that points at this parent is erased
   * by the very same DELETE. Filtering it out of the decision would hide a
   * real loss.
   */
  readonly count: number;
  /**
   * Of those, the rows carrying the caller's `tenant_id` — or `null` when the
   * child table has no `tenant_id` column at all (see `hasTenantId`).
   */
  readonly tenantCount: number | null;
  /** `count - tenantCount`; rows pointing at this parent from another tenant. */
  readonly foreignTenantCount: number;
}

/** Per-table result of a live cascade count. */
export interface LiveCascadeCountBreakdown {
  readonly parentTable: string;
  readonly parentColumn: string;
  readonly parentId: string;
  /** Every covered child, counted — including the zeroes. */
  readonly perTable: readonly LiveCascadeChildCount[];
  /** Only the children that hold rows, biggest first. */
  readonly blocking: readonly LiveCascadeChildCount[];
  /** Sum of `count` over every covered child (a row count, not an amount). */
  readonly total: number;
  /** `"12 grades, 3 timetables"` — ready to drop into a 409 message. */
  readonly summary: string;
}

/**
 * Raised when the guard COULD NOT COUNT. "Could not look" is never the same
 * answer as "no rows", so this refuses the delete instead of allowing it. It
 * extends ConflictException so an uncaught one still surfaces as a 409 refusal
 * rather than a 500 that a client might retry straight into a data loss.
 */
export class LiveCascadeCountUnverifiableError extends ConflictException {}

/** Minimal shape this helper needs — satisfied by `Prisma.TransactionClient`. */
export interface LiveCascadeCountClient {
  $queryRaw(query: Prisma.Sql, ...values: unknown[]): Promise<unknown>;
}

const LIVE_CASCADE_GUARD = { errorPrefix: 'live cascade guard' } as const;
/**
 * Read at call time so the allow-list is always the registry as it stands.
 * Not filtered: `assertSafeIdentifier` rejects a malformed registry entry
 * outright, so a bad entry fails closed instead of being silently dropped.
 */
const liveCascadeNames = (pick: (child: LiveCascadeChild) => string) => [
  ...new Set(Object.values(LIVE_CASCADE_CHILDREN).flat().map(pick)),
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `null` means "not a usable number" — which must never read as zero. */
const toRowCount = (value: unknown): number | null => {
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

interface CountRow {
  child_table?: unknown;
  fk_column?: unknown;
  total?: unknown;
  in_tenant?: unknown;
}

/**
 * One `SELECT` per covered child, unioned into a single round trip.
 *
 * Tables WITH a `tenant_id` column carry the caller's tenant explicitly —
 * Prisma is service_role and bypasses RLS, so nothing else scopes the query.
 * A child registered with `hasTenantId: false` has no tenant column to filter
 * on (every current registry entry sets it true, so this path is a guard for
 * future entries), and inventing one would make the query error and the guard refuse every
 * delete. They are tenant-scoped through the PARENT instead: the count only
 * sees a row whose parent id is a parent row of the caller's tenant
 * (`parent_id IN (SELECT id FROM <parent> WHERE tenant_id = $tenant)`), so the
 * query itself enforces the tenant predicate and does not depend on the caller
 * having locked the parent first. Locking the parent (`lockAcademicParent`)
 * is still required, but only to close the race with a concurrent insert.
 */
function childCountQuery(
  child: LiveCascadeChild,
  parentTable: string,
  parentId: string,
  tenantId: string,
): Prisma.Sql {
  const table = Prisma.raw(
    `public.${assertSafeIdentifier(child.table, 'table', {
      ...LIVE_CASCADE_GUARD,
      allowed: liveCascadeNames((c) => c.table),
    })}`,
  );
  const fk = Prisma.raw(
    assertSafeIdentifier(child.fkColumn, 'column', {
      ...LIVE_CASCADE_GUARD,
      allowed: liveCascadeNames((c) => c.fkColumn),
    }),
  );
  const parent = Prisma.raw(
    `public.${assertSafeIdentifier(parentTable, 'parent table', {
      ...LIVE_CASCADE_GUARD,
      allowed: Object.keys(LIVE_CASCADE_CHILDREN),
    })}`,
  );
  // A child without tenant_id is visible only through a parent of this tenant.
  const parentScope = child.hasTenantId
    ? Prisma.empty
    : Prisma.sql` AND ${fk} IN (SELECT id FROM ${parent} WHERE tenant_id = ${tenantId}::uuid)`;
  const inTenant = child.hasTenantId
    ? Prisma.sql`count(*) FILTER (WHERE tenant_id = ${tenantId}::uuid)::bigint`
    : Prisma.sql`NULL::bigint`;
  return Prisma.sql`
    SELECT ${child.table}::text AS child_table,
           ${child.fkColumn}::text AS fk_column,
           count(*)::bigint AS total,
           ${inTenant} AS in_tenant
    FROM ${table}
    WHERE ${fk} = ${parentId}::uuid${parentScope}`;
}

/**
 * Count every LIVE cascade child of `parentTable` that references `parentId`.
 *
 * Works for tables Prisma does not model, because it goes through `$queryRaw`
 * against the live table rather than through a delegate.
 *
 * Returns a PER-TABLE breakdown (not just a total) so the caller's 409 can
 * name what blocks the delete.
 *
 * MUST be called inside the same transaction that performs the delete, after
 * the parent row is locked (`lockAcademicParent`) — otherwise a child inserted
 * between the count and the delete is cascade-erased with both requests
 * reporting success.
 *
 * FAILS CLOSED: an unknown parent, an unexpected parent column, a malformed
 * id, a client that cannot run raw SQL, a query that throws, a result that is
 * not a row set, a child missing from the result set, or a count that is not a
 * number all raise instead of returning zero.
 */
export async function countLiveCascadeChildren(
  tx: LiveCascadeCountClient,
  parentTable: string,
  parentColumn: string,
  parentId: string,
  tenantId: string,
): Promise<LiveCascadeCountBreakdown> {
  const children = Object.hasOwn(LIVE_CASCADE_CHILDREN, parentTable)
    ? LIVE_CASCADE_CHILDREN[parentTable]
    : undefined;
  const expectedColumn = Object.hasOwn(LIVE_CASCADE_PARENT_COLUMN, parentTable)
    ? LIVE_CASCADE_PARENT_COLUMN[parentTable]
    : undefined;
  if (!children || !expectedColumn) {
    throw new Error(
      'live cascade guard: no derived cascade map for parent table ' +
        `${JSON.stringify(parentTable)}; refusing to guess`,
    );
  }
  if (parentColumn !== expectedColumn) {
    throw new Error(
      `live cascade guard: ${parentTable} cascades are keyed on ` +
        `${expectedColumn}, not ${JSON.stringify(parentColumn)}`,
    );
  }
  if (!UUID.test(parentId) || !UUID.test(tenantId)) {
    throw new Error(
      'live cascade guard: parentId and tenantId must be uuids; refusing to ' +
        'run an unqualified count',
    );
  }
  if (typeof tx?.$queryRaw !== 'function') {
    throw new LiveCascadeCountUnverifiableError(
      `Cannot delete this ${parentTable} record: the cascade guard has no raw ` +
        'SQL client, so it could not verify what the delete would erase.',
    );
  }

  const sql = Prisma.sql`${Prisma.join(
    children.map((child) =>
      childCountQuery(child, parentTable, parentId, tenantId),
    ),
    ' UNION ALL ',
  )}`;

  let rows: unknown;
  try {
    rows = await tx.$queryRaw(sql);
  } catch (error) {
    throw new LiveCascadeCountUnverifiableError(
      `Cannot delete this ${parentTable} record: the cascade guard could not ` +
        `count its dependants (${(error as Error)?.message ?? 'unknown error'}).`,
    );
  }
  if (!Array.isArray(rows)) {
    throw new LiveCascadeCountUnverifiableError(
      `Cannot delete this ${parentTable} record: the cascade guard's count ` +
        'returned no row set, and "could not look" is not "no rows".',
    );
  }

  const byKey = new Map<string, CountRow>();
  for (const row of rows as CountRow[]) {
    byKey.set(`${String(row?.child_table)}.${String(row?.fk_column)}`, row);
  }

  const perTable: LiveCascadeChildCount[] = children.map((child) => {
    const row = byKey.get(`${child.table}.${child.fkColumn}`);
    const count = row ? toRowCount(row.total) : null;
    if (count === null) {
      throw new LiveCascadeCountUnverifiableError(
        `Cannot delete this ${parentTable} record: the cascade guard could ` +
          `not count ${child.table}.${child.fkColumn}, and an unverifiable ` +
          'table must not be treated as empty.',
      );
    }
    const tenantCount = child.hasTenantId ? toRowCount(row?.in_tenant) : null;
    if (child.hasTenantId && tenantCount === null) {
      throw new LiveCascadeCountUnverifiableError(
        `Cannot delete this ${parentTable} record: the cascade guard could ` +
          `not tenant-qualify its count of ${child.table}.${child.fkColumn}.`,
      );
    }
    return {
      ...child,
      count,
      tenantCount,
      foreignTenantCount: tenantCount === null ? 0 : count - tenantCount,
    };
  });

  const blocking = perTable
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count || a.table.localeCompare(b.table));

  return {
    parentTable,
    parentColumn,
    parentId,
    perTable,
    blocking,
    total: perTable.reduce((sum, c) => sum + c.count, 0),
    summary: blocking.map((c) => `${c.count} ${c.table}`).join(', '),
  };
}

/**
 * Refuse (409) while ANY live cascade child still references the parent, and
 * name every blocking table in the message.
 *
 * `label` is the noun used in that message ('term', 'grade level', ...).
 */
export async function assertNoLiveCascadeChildren(
  tx: LiveCascadeCountClient,
  parentTable: string,
  parentColumn: string,
  parentId: string,
  tenantId: string,
  label: string,
): Promise<LiveCascadeCountBreakdown> {
  const breakdown = await countLiveCascadeChildren(
    tx,
    parentTable,
    parentColumn,
    parentId,
    tenantId,
  );
  if (breakdown.total > 0) {
    throw new ConflictException(
      `Cannot delete ${label}: ${breakdown.total} dependent record(s) ` +
        `would be permanently erased by the cascade (${breakdown.summary}). ` +
        'Remove or reassign them first.',
    );
  }
  return breakdown;
}
