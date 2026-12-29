import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { lockLearnerYears } from '../enrolment-read/learner-year-lock.helper';
import {
  learnersHeldByMembership,
  learnersWithdrawnInYear,
} from '../enrolment-read/current-enrolments.helper';
import {
  hasMembershipStore,
  type MembershipReader,
} from '../enrolment-read/membership-store';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { assertYearNotHeld, heldRowIds } from './enrollment-held-year.helper';
import type { PromotionResult } from './enrollment-promotion-partition';

/**
 * F0745 — the AUTHORITATIVE active natural key for a core class enrolment.
 *
 * A student may hold at most ONE active (`enrolled`/legacy `active`, not
 * soft-deleted) core enrolment per (tenant, academic year). The section is NOT
 * part of that key: moving between sections of one year is the explicit
 * transfer / promotion workflow, never a second live row.
 *
 * Nothing in the LIVE database enforces this:
 *   - `@@unique([student_id, academic_year_id, term_id])` (baseline.sql:10018)
 *     never fires because every one of these routes leaves `term_id` NULL and
 *     Postgres treats NULLs as distinct;
 *   - `student_enrollments_active_unique` (migration 20260717000000) is
 *     `(student_id, class_section_id, academic_year_id)` — SECTION-scoped, so
 *     it cannot collide two different-section inserts for the same year.
 *
 * So the application read below is the only thing standing between a student
 * and two live rosters (double attendance, double reporting, double fee
 * generation). Both writer paths — single create and promotion — must key their
 * duplicate guard on (student_id, academic_year_id) through this file, exactly
 * as both bulk paths already do (enrollments-bulk.service.ts, and
 * enrollment-bulk-dedupe.ts's EnrollmentNaturalKey).
 *
 * Every read is tenant-scoped: Prisma connects as service_role and BYPASSES
 * RLS, so the explicit `tenant_id` here is the only isolation.
 */

type ActiveYearClient = Pick<Prisma.TransactionClient, 'student_enrollments'> &
  MembershipReader;

/**
 * The student's live enrolment for this academic year, in ANY section, or null.
 *
 * Pass a transaction client to make the read authoritative against concurrent
 * writers; the plain PrismaService overload is the sequential guard.
 */
export async function findActiveYearEnrollment(
  client: ActiveYearClient | PrismaService,
  tenantId: string,
  studentId: string,
  academicYearId: string,
  status: string | string[] = ENROLLED_STATUSES,
) {
  // FR-020: a held learner-year takes no stored row, enrolled or withdrawn.
  await assertYearNotHeld(client, tenantId, studentId, academicYearId);
  return client.student_enrollments.findFirst({
    where: {
      deleted_at: null,
      student_id: studentId,
      academic_year_id: academicYearId,
      status: Array.isArray(status) ? { in: status } : status,
      tenant_id: tenantId,
    },
  });
}

/**
 * The subset of `studentIds` that ALREADY hold a live enrolment in this
 * academic year, in ANY section — the batch form of the guard above, used by
 * the promotion writer to skip students it must not give a second live row.
 *
 * Bounded by the WHERE clause, deliberately NOT capped with `take`: the read is
 * already at most one row per probed student (`student_id: { in: uniqueIds }`
 * plus `distinct`). A `take` here would be a silent cap that presents an
 * already-enrolled student as free to promote — the exact failure the promotion
 * path's "no silent cap" invariant test guards against.
 */
export async function listStudentsActiveInYear(
  tx: ActiveYearClient,
  tenantId: string,
  academicYearId: string,
  studentIds: string[],
): Promise<Set<string>> {
  const uniqueIds = [...new Set(studentIds)];
  if (uniqueIds.length === 0) return new Set<string>();
  const rows = await tx.student_enrollments.findMany({
    where: {
      deleted_at: null,
      tenant_id: tenantId,
      academic_year_id: academicYearId,
      status: { in: ENROLLED_STATUSES },
      student_id: { in: uniqueIds },
    },
    // prisma-scan-allow-unbounded: at most one row per probed student
    // (`student_id: { in: uniqueIds }` + distinct). Capping it would let an
    // already-enrolled student slip past the guard.
    select: { student_id: true },
    distinct: ['student_id'],
  });
  const held = await learnersHeldByMembership(
    tx,
    tenantId,
    academicYearId,
    uniqueIds,
  );
  return new Set([...rows.map((row) => row.student_id), ...held]);
}

/** The per-item error a promotion reports for a student already active in the target year. */
export const ALREADY_ACTIVE_IN_YEAR_ERROR =
  'Student already has an active enrollment for this academic year';

/** The per-item error for a learner whose enrolment of that year was withdrawn. */
export const WITHDRAWN_IN_YEAR_ERROR =
  'Student has a withdrawn enrollment for that academic year';

/** The per-item outcome of a candidate left enrolled because its student is already active elsewhere that year. */
export function alreadyActiveResults(
  blocked: { id: string; withdrawn?: boolean }[],
): PromotionResult[] {
  return blocked.map((e) => ({
    enrollmentId: e.id,
    success: false,
    error: e.withdrawn ? WITHDRAWN_IN_YEAR_ERROR : ALREADY_ACTIVE_IN_YEAR_ERROR,
  }));
}

/** The learners of those rows whose own academic year is held or withdrawn. */
async function learnersOfHeldRows(
  tx: ActiveYearClient,
  tenantId: string,
  rowIds: string[],
  targetYearId: string,
): Promise<{ held: string[]; withdrawn: string[] }> {
  if (!hasMembershipStore(tx)) return { held: [], withdrawn: [] };
  const rows = await tx.student_enrollments.findMany({
    where: { id: { in: rowIds }, tenant_id: tenantId, deleted_at: null },
    select: { id: true, student_id: true, academic_year_id: true },
    take: rowIds.length,
  });
  // FR-023: source and target years, in one sorted pass, before any claim.
  await lockLearnerYears(
    tx,
    tenantId,
    rows.flatMap((r) => [
      { learnerId: r.student_id, academicYearId: r.academic_year_id },
      { learnerId: r.student_id, academicYearId: targetYearId },
    ]),
  );
  const heldRows = await heldRowIds(tx, tenantId, rows);
  const withdrawn: string[] = [];
  for (const year of new Set(rows.map((r) => r.academic_year_id))) {
    const ofYear = rows.filter((r) => r.academic_year_id === year);
    withdrawn.push(
      ...(await learnersWithdrawnInYear(
        tx,
        tenantId,
        year,
        ofYear.map((r) => r.student_id),
      )),
    );
  }
  return {
    held: rows.filter((r) => heldRows.has(r.id)).map((r) => r.student_id),
    withdrawn,
  };
}

/**
 * INV-CONC-017: split promotion candidates BEFORE the enrolled→completed claim.
 * `blocked` are candidates whose student already holds a live enrolment in the
 * target year in a section OTHER than the target; they must stay enrolled (the
 * source row is not completed without a promoted_to link). A student already in
 * the target section is not blocked: the idempotent replay still links to that
 * row. Candidates are excluded from the probe because, for a same-year
 * promotion, the source rows are themselves live in the target year - the same
 * reading the post-claim writer gets, where claimed rows are already completed.
 */
export async function partitionAlreadyActiveInYear<
  T extends { id: string; student_id: string },
>(
  tx: ActiveYearClient,
  tenantId: string,
  target: { academicYearId: string; toClassSectionId: string },
  candidates: T[],
): Promise<{ free: T[]; blocked: (T & { withdrawn?: boolean })[] }> {
  if (candidates.length === 0) return { free: [], blocked: [] };
  // FR-021: an old row of a held source year is not completed or promoted.
  // Read first: it takes the learner-year locks the other reads decide under.
  const source = await learnersOfHeldRows(
    tx,
    tenantId,
    candidates.map((c) => c.id),
    target.academicYearId,
  );
  const candidateIds = new Set(candidates.map((c) => c.id));
  const rows = await tx.student_enrollments.findMany({
    where: {
      deleted_at: null,
      tenant_id: tenantId,
      academic_year_id: target.academicYearId,
      class_section_id: { not: target.toClassSectionId },
      status: { in: ENROLLED_STATUSES },
      student_id: { in: [...new Set(candidates.map((c) => c.student_id))] },
    },
    // prisma-scan-allow-unbounded: rows of the probed students only, in one
    // academic year (a student holds at most a handful of live rows). No
    // `distinct`: a candidate row is filtered out after the read, so distinct
    // could drop the one live row that blocks the student.
    select: { id: true, student_id: true },
  });
  const held = await learnersHeldByMembership(
    tx,
    tenantId,
    target.academicYearId,
    candidates.map((c) => c.student_id),
  );
  const withdrawn = new Set([
    ...source.withdrawn,
    ...(await learnersWithdrawnInYear(
      tx,
      tenantId,
      target.academicYearId,
      candidates.map((c) => c.student_id),
    )),
  ]);
  const active = new Set([
    ...rows.filter((r) => !candidateIds.has(r.id)).map((r) => r.student_id),
    ...held,
    ...source.held,
  ]);
  return {
    free: candidates.filter((c) => !active.has(c.student_id)),
    blocked: candidates
      .filter((c) => active.has(c.student_id))
      // A withdrawn learner is not "already enrolled": say which it is.
      .map((c) =>
        withdrawn.has(c.student_id) ? { ...c, withdrawn: true } : c,
      ),
  };
}
