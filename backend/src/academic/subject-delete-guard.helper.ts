import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { refuseDerivedSubject } from '../common/academic-derived-row.helper';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';
import { PrismaService } from '../prisma/prisma.service';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';

/**
 * F0530 — safe hard-delete for `subjects`.
 *
 * `subjects` has NO `deleted_at` column, so DELETE /academic/subjects/:id is a
 * hard delete and every `ON DELETE CASCADE` child is erased by Postgres with no
 * error and no recovery path.
 *
 * THE CHILD LIST BELOW IS DERIVED FROM THE LIVE DDL, NOT FROM schema.prisma.
 * 42 migrations are unapplied, so schema.prisma is the DESIRED schema; the
 * contract that production actually enforces is
 * `supabase/migrations/20260117000000_baseline.sql` plus applied migrations.
 * That baseline declares 21 foreign keys on `subjects(id)`; no later migration
 * drops or alters any of them (verified: zero post-baseline files reference
 * `subjects` in a FOREIGN KEY clause). Their delete rules are:
 *
 *   CASCADE  (14) — erased, listed in SUBJECT_CASCADE_CHILDREN below
 *   SET NULL  (3) — assessments, exam_prep_modules, homework_assignments
 *   NO ACTION (4) — assignments, grade_trends, learning_materials,
 *                   mean_score_cache  (these BLOCK the delete in Postgres)
 *
 * An earlier fix counted only 8 of the 14 cascade children. The six it missed
 * are why this reopened, and three of them cascade a second level into work
 * students submitted:
 *
 *   online_quizzes         -> quiz_attempts, quiz_questions
 *   practical_assessments  -> practical_assessment_scores
 *   discussion_forums      -> forum_topics, forum_posts
 *   class_subject_teachers, staff_class_assignments, term_grade_summaries
 *
 * SIX of the fourteen have no model in schema.prisma at all, so there is no
 * `tx.<table>.count()` delegate for them. Counting through Prisma delegates
 * would therefore re-introduce the exact blind spot this guard exists to close:
 * the delegates track the desired schema, and the cascade tracks the live one.
 * Every child is counted through raw SQL against the live table instead, from
 * ONE list that the spec pins against the baseline DDL.
 *
 * The count and the delete must also be ONE atomic step. Counting first and
 * deleting after is a race: a child committed in between is not counted and is
 * then cascade-erased, with both requests reporting success. PostgreSQL's FK
 * insert takes a key-share lock on the parent, so holding `SELECT ... FOR
 * UPDATE` on the subject across both forces the inserting transaction to
 * either finish before the counts or wait until after the delete.
 */

/**
 * Every `subjects(id)` FK declared `ON DELETE CASCADE` in the live baseline
 * DDL. Removing an entry silently re-opens a data-loss hole, so the spec
 * asserts this list against the DDL itself.
 */
export const SUBJECT_CASCADE_CHILDREN = [
  'class_subject_teachers',
  'class_subjects',
  'course_materials',
  'discussion_forums',
  'exam_timetable_entries',
  'grades',
  'lms_assignments',
  'online_quizzes',
  'practical_assessments',
  'staff_class_assignments',
  'staff_subject_assignments',
  'subject_assignments',
  'term_grade_summaries',
  'timetable_entries',
] as const;

/**
 * Live delete rule is SET NULL — the row survives but is silently detached
 * from its subject. `assessments` is counted anyway because detaching a
 * published assessment from its subject corrupts every report that groups by
 * subject, and a 409 telling the admin to reassign is recoverable where a
 * silent detach is not. `exam_prep_modules` and `homework_assignments` are the
 * other two SET NULL children and are deliberately NOT counted: they are
 * reassignable teaching material, not graded records.
 */
export const SUBJECT_DETACH_CHILDREN_COUNTED = ['assessments'] as const;

/** Every table the delete guard counts. */
export const SUBJECT_DELETE_GUARD_TABLES = [
  ...SUBJECT_CASCADE_CHILDREN,
  ...SUBJECT_DETACH_CHILDREN_COUNTED,
] as const;

const DEPENDENT_LABEL =
  'grades, class subjects, class subject teachers, subject assignments, ' +
  'staff class assignments, staff subject assignments, course materials, ' +
  'timetable entries, exam timetable entries, term grade summaries, ' +
  'LMS assignments (and their student submissions), online quizzes (and ' +
  'their attempts), practical assessments (and their scores), discussion ' +
  'forums (and their posts) or assessments';

/**
 * Total live rows that the cascade would erase (or silently detach), counted
 * inside the caller's transaction so the FOR UPDATE lock still covers them.
 *
 * Table names are compile-time literals from the const list above and never
 * request data, which is what makes `Prisma.raw` safe here.
 */
async function countSubjectDependents(
  tx: Prisma.TransactionClient,
  subjectId: string,
  tenantId: string,
): Promise<number> {
  const perTable = SUBJECT_DELETE_GUARD_TABLES.map(
    (table) => Prisma.sql`
      SELECT count(*) AS n FROM ${Prisma.raw(
        `public.${assertSafeIdentifier(table, 'subject dependent table', {
          allowed: SUBJECT_DELETE_GUARD_TABLES,
        })}`,
      )}
      WHERE subject_id = ${subjectId}::uuid AND tenant_id = ${tenantId}::uuid`,
  );
  const rows = await tx.$queryRaw<Array<{ total: bigint | number | null }>>(
    Prisma.sql`SELECT COALESCE(SUM(n), 0)::bigint AS total
       FROM (${Prisma.join(perTable, ' UNION ALL ')}) AS subject_dependents`,
  );

  // A guard that cannot read its own count must NOT read as "zero dependents".
  // Rendering a failed count as a legitimate empty result is precisely how the
  // cascade gets to erase student work while the API reports success.
  const total = Number(rows[0]?.total ?? NaN);
  if (!Number.isFinite(total))
    throw new Error(
      'Subject dependency guard could not read its dependent count; ' +
        'refusing to delete.',
    );
  return total;
}

/**
 * Delete a tenant-owned subject, refusing (409) while ANY counted dependent
 * still references it. A genuinely unreferenced subject still deletes exactly
 * as before; a subject in another tenant (or already gone) 404s instead of
 * reporting a successful no-op.
 */
export function deleteSubjectSafely(
  prisma: PrismaService,
  id: string,
  tenantId: string,
) {
  return deleteParentWithLockedGuard(
    prisma,
    'subjects',
    id,
    tenantId,
    () => new NotFoundException('Subject not found'),
    async (tx) => {
      await refuseDerivedSubject(tx, id, tenantId);
      const dependents = await countSubjectDependents(tx, id, tenantId);
      if (dependents > 0) {
        throw new ConflictException(
          `Cannot delete subject: ${dependents} dependent record(s) ` +
            `(${DEPENDENT_LABEL}) reference it. ` +
            'Remove or reassign them first.',
        );
      }
      return tx.subjects.deleteMany({ where: { id, tenant_id: tenantId } });
    },
  );
}
