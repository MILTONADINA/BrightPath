import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { refuseDerivedRow } from '../common/academic-derived-row.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  AcademicTransaction,
  lockAcademicParent,
  runAcademicSerialized,
} from './academic-parent-lock';
import {
  LIVE_CASCADE_PARENT_COLUMN,
  assertNoLiveCascadeChildren,
  countLiveCascadeChildren,
} from './live-cascade-children.helper';

/**
 * R9-10-sib cascade guard for academic parent deletes (courses, programs).
 *
 * Neither `courses` nor `programs` has a deleted_at column (hard-delete only),
 * and several of their child FKs are onDelete: Cascade — most critically
 * student_course_enrollments / student_program_enrollments, which carry real
 * student academic state (grade, credits_earned, GPA, registration_number).
 * A bare deleteMany on the parent would silently cascade-wipe every dependent
 * row. Mirrors terms.service.remove (R9-10): count tenant-scoped dependents and
 * block the delete with a 409 when any exist, so the caller must
 * remove/archive them first.
 *
 * Extracted as a typedef-DI helper to keep courses/programs service files under
 * the 200-line backend-service god-file limit.
 */
function reject(label: string, total: number, dependents: string): never {
  throw new ConflictException(
    `Cannot delete ${label}: ${total} dependent record(s) (${dependents}) ` +
      `reference it. Remove or archive those first.`,
  );
}

/**
 * Block a `courses` hard-delete while ANY live `ON DELETE CASCADE` child still
 * references it.
 *
 * DERIVED, NOT HAND-LISTED. The set comes from `LIVE_CASCADE_CHILDREN.courses`,
 * which `live-cascade-children.helper.spec.ts` re-derives from the live DDL, so
 * it cannot drift back out of sync with the cascade that actually runs.
 *
 * The previous body counted THREE children through Prisma delegates
 * (student_course_enrollments, course_offerings, lms_assignments). All three
 * are genuine cascade children — nothing here was a false blocker — but the
 * live DDL declares NINE cascade foreign keys on `courses(id)`, and the six it
 * never counted were erased with the API returning success:
 *
 *   • `course_materials.course_id` — the uploaded teaching material rows
 *     (baseline `course_materials_course_id_fkey`).
 *   • `course_prerequisites.course_id` AND
 *     `course_prerequisites.prerequisite_course_id` — TWO separate cascade
 *     keys, so deleting a course also erases the rows in which OTHER courses
 *     named it as their prerequisite, silently rewriting their entry
 *     requirements. The table has NO Prisma model, so no `tx.<table>.count()`
 *     could ever have seen either key.
 *   • `discussion_forums.course_id` — written through raw SQL by
 *     LmsForumsService, no Prisma model either, and itself a cascade parent of
 *     forum_topics/forum_posts, so a whole discussion tree went with it.
 *   • `program_courses.course_id` — the authored curriculum map (year_level,
 *     semester, is_core): which programmes taught this course, and how.
 *   • `exam_timetable_slots.course_id` — added by the APPLIED migration
 *     20260610190200_wave_d_university.sql:245, so it is invisible to the
 *     baseline alone.
 *
 * NOTHING WAS DROPPED as not-a-cascade: `courses` has ten inbound foreign keys
 * in the live DDL and the tenth, `assessments.course_id`, is SET NULL, not
 * RESTRICT/NO ACTION. It was not counted before and is not counted now — the
 * assessment survives the delete detached, which is a different problem with a
 * different remedy. (`course_sections.course_id` looks like an eleventh but
 * references `university_courses`, a different table.)
 *
 * TENANT SCOPING. Every count carries an explicit `tenant_id` except on
 * `course_prerequisites` and `program_courses`, whose baseline CREATE TABLE has
 * no `tenant_id` column; those two are counted by the parent foreign key alone.
 * That is still tenant-safe because `lockAcademicParent` has already proved
 * this course belongs to the caller's tenant, and the rows are selected by that
 * course's id. It is also the fail-safe direction: naming a column that may not
 * exist would make the count error and refuse every delete.
 *
 * Fails CLOSED — an unreadable table raises rather than counting as zero — and
 * must run inside the delete's own transaction, after `lockAcademicParent`.
 */
export async function assertNoCourseDependents(
  prisma: AcademicTransaction,
  courseId: string,
  tenantId: string,
): Promise<void> {
  const breakdown = await countLiveCascadeChildren(
    prisma,
    'courses',
    LIVE_CASCADE_PARENT_COLUMN.courses,
    courseId,
    tenantId,
  );
  if (breakdown.total > 0) {
    reject('course', breakdown.total, breakdown.summary);
  }
}

/**
 * Block a `programs` hard-delete while ANY live `ON DELETE CASCADE` child still
 * references it.
 *
 * DERIVED, NOT HAND-LISTED. The set comes from
 * `LIVE_CASCADE_CHILDREN.programs`, which is re-derived from the live DDL by
 * `live-cascade-children.helper.spec.ts`. The previous hand-list counted two of
 * the four live cascade children through Prisma delegates and missed:
 *
 *   • `program_credit_requirements` — the GRADUATION REQUIREMENTS of the
 *     programme (requirement_type / min_credits / max_credits). It has NO
 *     Prisma model, so NO `tx.<table>.count()` could ever have seen it: the
 *     cascade erased every requirement row while the API returned 200.
 *   • `program_courses` — see below.
 *
 * THE `program_courses` EXCLUSION NO LONGER HOLDS. It was excluded as a "pure
 * join table [that] carries no tenant-owned data". Both halves of that are now
 * false against the live DDL: the baseline row is
 * (program_id, course_id, year_level, semester, is_core) — the authored
 * curriculum map, i.e. WHICH courses make up the programme, in which year and
 * semester, and which of them are core — and it is not recoverable from either
 * side once erased; and migration 20260321000002_add_tenant_id_to_fk_tables.sql
 * (applied — it precedes the ledger head 20260726140338) added a `tenant_id`
 * column plus a tenant RLS policy to it. So it blocks like every other cascade
 * child. (`LIVE_CASCADE_CHILDREN` still declares `hasTenantId: false` for it,
 * which is the fail-safe direction: it only drops the tenant SPLIT of the
 * count, never the blocking total, whereas naming a column that might not exist
 * would make the guard refuse every delete.)
 *
 * NOTHING WAS DROPPED as not-a-cascade here: `programs` has five inbound FKs in
 * the live DDL, and the fifth — `class_sections.program_id` — is SET NULL, not
 * RESTRICT/NO ACTION, so it was never counted and is out of this guard's scope
 * (the section survives, detached).
 *
 * Fails CLOSED: if the count cannot be run or a table cannot be read, the
 * helper raises rather than reporting zero. Must run inside the delete's own
 * transaction, after `lockAcademicParent`.
 */
export async function assertNoProgramDependents(
  prisma: AcademicTransaction,
  programId: string,
  tenantId: string,
): Promise<void> {
  await assertNoLiveCascadeChildren(
    prisma,
    'programs',
    LIVE_CASCADE_PARENT_COLUMN.programs,
    programId,
    tenantId,
    'program',
  );
}

/**
 * Delete a term, refusing (409) while ANY live `ON DELETE CASCADE` child still
 * references it.
 *
 * THE COUNT IS DERIVED FROM THE LIVE DDL, NOT FROM PRISMA DELEGATES.
 * This guard used to count `grades` / `student_enrollments` / `invoices`
 * through `tx.<table>.count()`, and that mechanism was wrong twice over:
 *
 *   - It counted only 2 real cascade children (grades, invoices) out of the
 *     SEVEN the live DDL declares on `terms(id)`. The five it never counted —
 *     assessments, exam_sessions, student_report_cards, term_grade_summaries,
 *     timetables — were cascade-erased by PostgreSQL while this function
 *     returned success, and `student_report_cards` / `term_grade_summaries`
 *     ARE the graded record.
 *   - It COULD NOT have counted those two even in principle: neither has a
 *     model in schema.prisma, so no `tx.<table>.count()` delegate exists for
 *     them. A delegate tracks the DESIRED schema (42 migrations unapplied);
 *     the cascade tracks the LIVE one.
 *
 * `student_enrollments.term_id` is DROPPED from the count. Its live delete
 * rule is NO ACTION (baseline `student_enrollments_term_id_fkey`), so
 * PostgreSQL already refuses that delete with a foreign-key violation and
 * nothing is ever lost. Counting it only turned safe deletes into 409s.
 *
 * The count stays INSIDE the serialized transaction, after the `FOR UPDATE`
 * lock on the term: a child committed between an unlocked count and the delete
 * would be cascade-erased with both requests reporting success.
 */
export function deleteTermSafely(
  prisma: PrismaService,
  id: string,
  tenantId: string,
) {
  return runAcademicSerialized(prisma, async (tx) => {
    await lockAcademicParent(tx, 'terms', id, tenantId);
    const term = await tx.terms.findFirst({
      where: { id, tenant_id: tenantId },
      select: { source_calendar_organization_id: true },
    });
    refuseDerivedRow(term?.source_calendar_organization_id);
    await assertNoLiveCascadeChildren(
      tx,
      'terms',
      LIVE_CASCADE_PARENT_COLUMN.terms,
      id,
      tenantId,
      'term',
    );
    return tx.terms.deleteMany({ where: { id, tenant_id: tenantId } });
  });
}

/**
 * Block a grade_level hard-delete on what the LIVE cascade would really erase.
 *
 * The previous body was a complete inversion. It counted `student_enrollments`
 * and `classes` — the only two children whose live foreign keys are
 * `ON DELETE RESTRICT` (baseline lines 13194 and 11241), i.e. the two rows
 * PostgreSQL already refuses on its own. Counting them changed no outcome
 * except to block deletes that were safe. Meanwhile it counted NONE of the
 * three real `ON DELETE CASCADE` children, so a grade level with exam entries,
 * fee structures or form streams was hard-deleted and all of them were erased
 * with the API reporting success. `form_streams` has no Prisma model at all, so
 * no `tx.<table>.count()` could ever have seen it.
 *
 * Dropped from the count (already refused by PostgreSQL, so never ours to
 * block): `student_enrollments.grade_level_id` RESTRICT,
 * `classes.grade_level_id` RESTRICT. Also out of scope, by the same rule the
 * derived map applies everywhere: `class_sections.grade_level_id` SET NULL
 * (survives detached — a different problem), and
 * `announcements.target_grade_id` / `calendar_events.target_grade_id` NO ACTION
 * (refused by PostgreSQL).
 *
 * The count now comes from `LIVE_CASCADE_CHILDREN.grade_levels`, derived from
 * the live DDL and re-derived from it at test time, so it cannot drift again.
 * It runs inside the same serialized transaction and after the same
 * `FOR UPDATE` lock, so a child inserted in the check -> delete gap still
 * blocks.
 */
export function deleteGradeLevelSafely(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scopeWhere: Prisma.grade_levelsWhereInput = {},
) {
  return runAcademicSerialized(prisma, async (tx) => {
    await lockAcademicParent(tx, 'grade_levels', id, tenantId);
    const where = { ...scopeWhere, id, tenant_id: tenantId };
    const level = await tx.grade_levels.findFirst({
      where,
      select: { source_record: true },
    });
    if (!level) {
      throw new NotFoundException('Grade level not found');
    }
    refuseDerivedRow(level.source_record);
    await assertNoLiveCascadeChildren(
      tx,
      'grade_levels',
      LIVE_CASCADE_PARENT_COLUMN.grade_levels,
      id,
      tenantId,
      'grade level',
    );
    return tx.grade_levels.deleteMany({ where });
  });
}

export function deleteCourseSafely(
  prisma: PrismaService,
  id: string,
  tenantId: string,
) {
  return runAcademicSerialized(prisma, async (tx) => {
    await lockAcademicParent(tx, 'courses', id, tenantId);
    await assertNoCourseDependents(tx, id, tenantId);
    return tx.courses.deleteMany({ where: { id, tenant_id: tenantId } });
  });
}

export function deleteProgramSafely(
  prisma: PrismaService,
  id: string,
  tenantId: string,
) {
  return runAcademicSerialized(prisma, async (tx) => {
    await lockAcademicParent(tx, 'programs', id, tenantId);
    await assertNoProgramDependents(tx, id, tenantId);
    return tx.programs.deleteMany({ where: { id, tenant_id: tenantId } });
  });
}
