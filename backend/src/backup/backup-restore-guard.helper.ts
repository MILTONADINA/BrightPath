import { BadRequestException } from '@nestjs/common';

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
 */
export const CASCADE_DESCENDANTS: Record<string, readonly string[]> = {
  // academic_years.id ← 31 tables (directly or through classes/class_sections/
  // terms/exam_sessions/invoices/course_offerings/timetables).
  academic_years: [
    'activity_participation',
    'assessments',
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
  // terms.id ← 11 tables (assessments/exam_sessions/grades/invoices/timetables
  // and their own cascade children).
  terms: [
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
  // subjects.id ← 11 tables.
  subjects: [
    // See the academic_years note: Restrict is unapplied, live is Cascade.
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
  // departments.id ← 0 tables. Every department child is now onDelete:
  // Restrict, so deleting a department with delegations, HOD assignments or
  // staff memberships FAILS instead of silently cascading them away.
  departments: [],
};

type CountDelegate = {
  count: (args: { where: { tenant_id: string } }) => Promise<number>;
};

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
    for (const child of CASCADE_DESCENDANTS[parent] ?? []) {
      if (!handled.has(child)) exposed.add(child);
    }
  }
  return [...exposed].sort();
}

/**
 * Abort the restore if any table that would be cascade-wiped still holds rows
 * for this tenant. Returns the tables that could not be checked (delegate
 * missing) so the caller can log them — it never silently treats an
 * unverifiable table as empty.
 */
export async function assertNoCascadeWipe(
  prisma: unknown,
  tenantId: string,
  parents: readonly string[],
  handled: ReadonlySet<string>,
): Promise<{ unchecked: string[] }> {
  const client = prisma as Record<string, CountDelegate | undefined>;
  const tables = cascadeExposure(parents, handled);
  const unchecked: string[] = [];
  const checked: string[] = [];
  for (const table of tables) {
    const delegate = client[table];
    if (!delegate || typeof delegate.count !== 'function') {
      unchecked.push(table);
      continue;
    }
    checked.push(table);
  }
  const counts = await Promise.all(
    checked.map((t) =>
      (client[t] as CountDelegate).count({ where: { tenant_id: tenantId } }),
    ),
  );
  const populated = checked
    .map((table, i) => ({ table, count: counts[i] }))
    .filter((r) => r.count > 0);
  if (populated.length > 0) {
    const detail = populated.map((r) => `${r.count} ${r.table}`).join(', ');
    throw new BadRequestException(
      `Restore aborted: replacing ${parents.join('/')} would cascade-delete ` +
        `live data this backup does not re-create (${detail}). ` +
        'Restore is only supported on a tenant without such data. ' +
        'No changes were made.',
    );
  }
  return { unchecked };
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
