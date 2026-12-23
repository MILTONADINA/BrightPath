import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LIVE_CASCADE_CHILDREN } from '../academic/live-cascade-children.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';

/**
 * Data-loss guards for backup restore.
 *
 * The restore DELETES-then-recreates departments / academic_years / terms /
 * subjects. Every one of those parents has ON DELETE CASCADE children in
 * prisma/schema.prisma, so the delete does not stop at the parent row — it
 * reaches transitively into timetables, class_subjects, LMS material,
 * HOD/staff assignments, exam seating, invoice items and more. Anything that
 * cascades away and is NOT re-created by the same restore is destroyed with no
 * audit trail, so we count it FIRST and abort before touching anything.
 *
 * CASCADE_DESCENDANTS is the transitive closure of `onDelete: Cascade`
 * relations rooted at each restorable parent, derived from schema.prisma.
 * Every entry is a real Prisma model (asserted in the spec against
 * Prisma.dmmf) — a typo here would silently unguard a table.
 *
 * schema.prisma is NOT the whole database. Several live tables are written
 * through honest raw SQL because they were never modeled in Prisma, so a
 * DMMF-derived closure cannot see them at all; RAW_CASCADE_DESCENDANTS carries
 * those, sourced from the live migration contract instead.
 */
export const CASCADE_DESCENDANTS: Record<string, readonly string[]> = {
  // academic_years.id ← 31 tables (directly or through classes/class_sections/
  // terms/exam_sessions/invoices/course_offerings/timetables).
  academic_years: [
    'activity_participation',
    'assessments',
    // LIVE CASCADE via assessment_definitions_cohort_fk (classes ← academic_years)
    // in 20261110081422_assessment_policy_definition_versions.sql.
    'assessment_definitions',
    // LIVE CASCADE with NO Prisma @relation: baseline.sql:13275
    // student_pathway_selections_academic_year_id_fkey ... ON DELETE CASCADE,
    // but model student_pathway_selections (schema.prisma:5531) declares every
    // field as a bare @db.Uuid. The spec's closure walk only follows lines
    // containing '@relation(' + 'onDelete: Cascade', so it can NEVER emit this
    // table and the superset assertion passes vacuously for it. Written by
    // institution-jss-pathway.service.ts:64; restoring academic_years would
    // otherwise cascade-erase every JSS pathway selection, uncounted.
    'student_pathway_selections',
    // STILL CASCADE IN PRODUCTION. schema.prisma says Restrict, but that comes
    // from 20260816120000_w006_race_proof_delete_guards.sql, which is NOT
    // applied (the applied ledger stops at 20260726140338). This guard protects
    // the LIVE database, so it must follow the live constraint — dropping it
    // would let a restore cascade-erase students' submitted work.
    'assignment_submissions',
    'attendance_entries',
    'attendance_records',
    'bed_allocations',
    'class_sections',
    'class_subjects',
    'classes',
    'club_memberships',
    'course_materials',
    'course_offerings',
    'credit_note_applications',
    'exam_seating',
    'exam_sessions',
    'exam_timetable_entries',
    // Added with the fee policy versions Prisma model (BP-FEE-POLICY-DRAFT-001).
    // Migration 20261107120320 makes this a live ON DELETE CASCADE child of
    // academic_years. A restore would erase draft versions silently and fail
    // raw on published ones, so it must be counted here as well.
    'fee_policy_versions',
    'fee_structures',
    'grades',
    'invigilator_assignments',
    'invoice_items',
    'invoices',
    'lms_assignments',
    'semesters',
    'student_enrollments',
    'student_house_assignments',
    'student_subject_combinations',
    'subject_assignments',
    'terms',
    'timetable_entries',
    'timetables',
    'transport_assignments',
  ],
  // terms.id ← 12 tables (assessments/assessment_definitions/exam_sessions/grades/invoices/timetables
  // and their own cascade children).
  terms: [
    'assessment_definitions',
    'assessments',
    'credit_note_applications',
    'exam_seating',
    'exam_sessions',
    'exam_timetable_entries',
    'grades',
    'invigilator_assignments',
    'invoice_items',
    'invoices',
    'timetable_entries',
    'timetables',
  ],
  // subjects.id ← 12 tables.
  subjects: [
    // See the academic_years note: Restrict is unapplied, live is Cascade.
    'assessment_definitions',
    'assignment_submissions',
    'class_subjects',
    'course_materials',
    'exam_seating',
    'exam_timetable_entries',
    'grades',
    'invigilator_assignments',
    'lms_assignments',
    'staff_subject_assignments',
    'subject_assignments',
    'timetable_entries',
  ],
  // departments.id ← 3 tables, ALL LIVE CASCADE. schema.prisma declares these
  // Restrict, but that comes from 20260817011500_close_department_postgrest_bypass.sql,
  // which is NOT APPLIED (the ledger stops at 20260726140338). The applied
  // baseline is explicit:
  //   baseline.sql:11508 department_delegations_department_id_fkey ON DELETE CASCADE
  //   baseline.sql:12009 hod_assignments_department_id_fkey        ON DELETE CASCADE
  //   baseline.sql:13044 staff_departments_department_id_fkey      ON DELETE CASCADE
  // This guard protects the LIVE database, so it follows the live constraint.
  // (I emptied this list earlier after grepping only for the FK NAME and finding
  // baseline.sql in the results — the file mentions the FK, but as CASCADE.)
  departments: [
    'department_delegations',
    'hod_assignments',
    'staff_departments',
  ],
};

/**
 * Live cascade descendants that DO NOT EXIST in schema.prisma, so no Prisma
 * delegate and no DMMF walk can ever reach them.
 *
 * `discussion_forums` is created/read by LmsForumsService through $queryRaw
 * (POST /lms/forums, POST /lms/forums/:forumId/posts). The live constraint
 * contract (20260117000000_baseline.sql) is:
 *
 *   discussion_forums.subject_id -> subjects(id)          ON DELETE CASCADE
 *   discussion_forums.class_id   -> classes(id)           ON DELETE CASCADE
 *   forum_posts.forum_id         -> discussion_forums(id) ON DELETE CASCADE
 *   forum_topics.forum_id        -> discussion_forums(id) ON DELETE CASCADE
 *
 * and `classes.academic_year_id -> academic_years(id)` cascades too, which is
 * why forums hang off academic_years as well as subjects. forum_topics /
 * forum_replies carry no tenant_id column, so they cannot be counted directly —
 * they do not need to be: both `forum_posts.forum_id` and `forum_topics.forum_id`
 * are NOT NULL, so zero tenant forums proves the whole subtree is empty.
 */
export const RAW_CASCADE_DESCENDANTS: Record<string, readonly string[]> = {
  academic_years: ['discussion_forums', 'forum_posts'],
  subjects: ['discussion_forums', 'forum_posts'],
};

/**
 * Fully-qualified table name used to COUNT a raw descendant. Values are
 * compile-time literals from this file only — never request data — because they
 * are interpolated as SQL identifiers.
 */
/**
 * Tables countable only by raw SQL, because no Prisma delegate can reach them.
 *
 * The hand-listed pair came from the forum work. The rest are derived from
 * LIVE_CASCADE_CHILDREN, whose `hasPrismaModel: false` entries are exactly the
 * model-less live cascade children — deriving them means a newly-modelled (or
 * newly-cascading) table cannot silently become uncountable and therefore
 * "unverifiable", which aborts every restore rather than protecting anything.
 *
 * assertSafeIdentifier is applied before interpolation: these names reach
 * Prisma.raw, so a non-identifier must never get through, even though every
 * value here is a compile-time literal from this repo.
 */
const RAW_COUNT_TABLE: Record<string, string> = {
  discussion_forums: 'public.discussion_forums',
  forum_posts: 'public.forum_posts',
  ...Object.fromEntries(
    Object.values(LIVE_CASCADE_CHILDREN)
      .flat()
      .filter((child) => !child.hasPrismaModel)
      .map((child) => {
        assertSafeIdentifier(child.table, 'cascade child table');
        return [child.table, `public.${child.table}`];
      }),
  ),
};

/**
 * Own-key lookup on a plain-object map: a key such as `constructor` or
 * `__proto__` must read as absent, not as an inherited function.
 */
function ownEntry<T>(
  map: Readonly<Record<string, T>>,
  key: string,
): T | undefined {
  return Object.hasOwn(map, key) ? map[key] : undefined;
}

type CountDelegate = {
  count: (args: { where: { tenant_id: string } }) => Promise<number>;
};

type RawCapableClient = {
  $queryRaw?: (query: Prisma.Sql) => Promise<unknown>;
};

/**
 * Tenant-scoped COUNT for a table Prisma does not model. Returns `null` for
 * "could not look" — which is NEVER the same answer as "zero rows".
 */
async function rawTenantCount(
  client: RawCapableClient,
  table: string,
  tenantId: string,
): Promise<number | null> {
  // Own-key lookup: `constructor` and friends are not count tables.
  const qualified = ownEntry(RAW_COUNT_TABLE, table);
  if (!qualified || typeof client.$queryRaw !== 'function') return null;
  let rows: unknown;
  try {
    rows = await client.$queryRaw(Prisma.sql`
      SELECT COUNT(*)::bigint AS count
      FROM ${Prisma.raw(
        assertSafeIdentifier(qualified, 'restore count table', {
          qualified: true,
          allowed: Object.values(RAW_COUNT_TABLE),
        }),
      )}
      WHERE tenant_id = ${tenantId}::uuid
    `);
  } catch {
    return null;
  }
  if (!Array.isArray(rows)) return null;
  const value = (rows[0] as { count?: unknown } | undefined)?.count;
  if (value === undefined || value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Tables that would be cascade-deleted by deleting `parents`, minus the tables
 * the same restore re-creates or was explicitly asked to clear (their loss is
 * the caller's stated intent).
 */
export function cascadeExposure(
  parents: readonly string[],
  handled: ReadonlySet<string>,
): string[] {
  const exposed = new Set<string>();
  for (const parent of parents) {
    const children = [
      ...(ownEntry(CASCADE_DESCENDANTS, parent) ?? []),
      ...(ownEntry(RAW_CASCADE_DESCENDANTS, parent) ?? []),
      // UNION with the DDL-derived map, never a replacement.
      //
      // The two maps above were hand-written from schema.prisma, which is the
      // DESIRED schema — 42 migrations are unapplied, so it disagrees with the
      // live database. Eleven live ON DELETE CASCADE children of
      // terms/subjects/academic_years were missing, and a missing table is not
      // merely uncounted: cascadeExposure skips it entirely, so it is never
      // pushed onto `unverifiable` either, defeating this file's own
      // FAILS-CLOSED contract. student_report_cards and term_grade_summaries —
      // a pupil's marks — were among them.
      //
      // LIVE_CASCADE_CHILDREN is re-derived from the applied DDL and has a
      // drift test that fails when a new cascade appears. Unioning can only
      // WIDEN what the guard refuses, so a stale hand-written entry can still
      // block a restore, but a live cascade can no longer slip past unseen.
      ...(ownEntry(LIVE_CASCADE_CHILDREN, parent) ?? []).map(
        (child) => child.table,
      ),
    ];
    for (const child of children) {
      if (!handled.has(child)) exposed.add(child);
    }
  }
  return [...exposed].sort();
}

/**
 * Abort the restore if any table that would be cascade-wiped still holds rows
 * for this tenant.
 *
 * FAILS CLOSED. A descendant with no Prisma delegate is counted through raw
 * SQL; a descendant that can be counted by NEITHER route aborts the restore.
 * Returning it for the caller to merely log (the previous behaviour) meant an
 * unverifiable table was, in practice, treated as empty and cascade-erased.
 *
 * MUST be called inside the same transaction that performs the delete, on the
 * transaction client, AFTER the target parent rows are locked — otherwise a
 * child committed between the count and the delete is cascade-erased with both
 * requests reporting success.
 */
export async function assertNoCascadeWipe(
  prisma: unknown,
  tenantId: string,
  parents: readonly string[],
  handled: ReadonlySet<string>,
): Promise<void> {
  requireTenantId(tenantId);
  const client = prisma as Record<string, CountDelegate | undefined> &
    RawCapableClient;
  const tables = cascadeExposure(parents, handled);
  const populated: { table: string; count: number }[] = [];
  const unverifiable: string[] = [];
  for (const table of tables) {
    const delegate = client[table];
    const count =
      delegate && typeof delegate.count === 'function'
        ? await delegate.count({ where: { tenant_id: tenantId } })
        : await rawTenantCount(client, table, tenantId);
    if (count === null) {
      unverifiable.push(table);
      continue;
    }
    if (count > 0) populated.push({ table, count });
  }
  if (populated.length > 0) {
    const detail = populated.map((r) => `${r.count} ${r.table}`).join(', ');
    throw new BadRequestException(
      `Restore aborted: replacing ${parents.join('/')} would cascade-delete ` +
        `live data this backup does not re-create (${detail}). ` +
        'Restore is only supported on a tenant without such data. ' +
        'No changes were made.',
    );
  }
  if (unverifiable.length > 0) {
    throw new BadRequestException(
      `Restore aborted: the cascade guard could not verify ` +
        `${unverifiable.length} table(s) that replacing ${parents.join('/')} ` +
        `would cascade-delete (${unverifiable.join(', ')}). ` +
        '"Could not look" is not "no rows", so the restore was refused. ' +
        'No changes were made.',
    );
  }
}

/**
 * The envelope's tenant id is a cross-check on the caller's. Ids are UUIDs, so
 * letter case does not tell two apart. Only a field that is absent altogether
 * passes (every delete and row carries the caller's tenant regardless, and the
 * request DTO refuses it); "", null or any other tenant is refused.
 */
export function assertBackupNamesCaller(
  claimed: string | null | undefined,
  tenantId: string,
): void {
  if (claimed === undefined) return;
  if (claimed?.toLowerCase() !== tenantId.toLowerCase()) {
    throw new BadRequestException(
      'Backup tenant ID does not match the current tenant. Cross-tenant restore is not allowed.',
    );
  }
}

/**
 * Reserved key inside `tables` used to ask for a table to be EMPTIED.
 *
 * An empty row array means "this backup carries no rows for that table", which
 * must be a no-op — otherwise a payload that merely omits a table silently
 * deletes every row in it (and cascades). Clearing a table is destructive, so
 * it has to be asked for explicitly:
 *
 *   tables: { subjects: [], __clear_tables: [{ table: 'subjects' }] }
 */
export const CLEAR_DIRECTIVE_KEY = '__clear_tables';

/** Parse + validate the explicit clear directive. Unknown tables fail loudly. */
export function parseClearDirective(
  tables: Record<string, unknown>,
  restorable: ReadonlySet<string>,
): Set<string> {
  const raw = tables[CLEAR_DIRECTIVE_KEY];
  if (raw === undefined) return new Set();
  if (!Array.isArray(raw)) {
    throw new BadRequestException(
      `${CLEAR_DIRECTIVE_KEY} must be an array of { table } objects`,
    );
  }
  const out = new Set<string>();
  for (const entry of raw) {
    const table = (entry as { table?: unknown } | null)?.table;
    if (typeof table !== 'string' || !restorable.has(table)) {
      throw new BadRequestException(
        `${CLEAR_DIRECTIVE_KEY} may only clear restorable tables ` +
          `(${[...restorable].join(', ')}); got ${JSON.stringify(table)}`,
      );
    }
    out.add(table);
  }
  return out;
}
