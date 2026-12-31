/**
 * Feature 96 FR-015, "current enrolments" of a learner, a class section or a
 * school: the memberships in force, else the stored legacy row of a learner-year
 * the membership store does not own. A learner is returned from one store.
 */
import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../common/complete-read.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  liveLearnerIds,
  loadMembershipFacts,
  type UnplacedMembership,
} from './membership-facts.helper';
import type { MembershipReader, SchoolScope } from './membership-store';
import { excludingSuperseded } from './superseded.helper';

export interface CurrentEnrolment {
  source: 'membership' | 'legacy';
  enrolmentId: string;
  learnerId: string;
  academicYearId: string;
  classSectionId: string;
  gradeLevelId: string;
}

export interface CurrentEnrolmentsQuery extends SchoolScope {
  learnerId?: string;
  classSectionId?: string;
  page?: number;
  limit?: number;
}

export type CurrentEnrolmentsDb = MembershipReader &
  Pick<Prisma.TransactionClient, 'student_enrollments'>;

const MAX_PAGE = 100;

export async function listCurrentEnrolments(
  db: CurrentEnrolmentsDb,
  q: CurrentEnrolmentsQuery,
) {
  const facts = await loadMembershipFacts(db, {
    tenantId: q.tenantId,
    organizationId: q.organizationId,
    ...(q.learnerId ? { learnerIds: [q.learnerId] } : {}),
  });
  const live = await liveLearnerIds(
    db,
    q,
    [...facts.placed, ...facts.unplaced].map((m) => m.learnerId),
  );
  const legacyWhere: Prisma.student_enrollmentsWhereInput = {
    tenant_id: q.tenantId,
    deleted_at: null,
    status: { in: ENROLLED_STATUSES },
    students: {
      tenant_id: q.tenantId,
      organization_id: q.organizationId,
      deleted_at: null,
    },
    ...(q.learnerId ? { student_id: q.learnerId } : {}),
    ...(q.classSectionId ? { class_section_id: q.classSectionId } : {}),
  };
  const legacy = await readCompleteSet(
    'school legacy enrolments',
    (take, cursorId) =>
      db.student_enrollments.findMany({
        where: excludingSuperseded(legacyWhere, facts.superseded),
        select: {
          id: true,
          student_id: true,
          academic_year_id: true,
          class_section_id: true,
          grade_level_id: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    { pageSize: 500, ceiling: 50_000 },
  );
  const rows: CurrentEnrolment[] = [
    ...facts.placed
      .filter(
        (m) =>
          live.has(m.learnerId) &&
          (!q.classSectionId || m.classSectionId === q.classSectionId),
      )
      .map((m) => ({
        source: 'membership' as const,
        enrolmentId: m.membershipId,
        learnerId: m.learnerId,
        academicYearId: m.academicYearId,
        classSectionId: m.classSectionId,
        gradeLevelId: m.gradeLevelId,
      })),
    ...legacy.map((r) => ({
      source: 'legacy' as const,
      enrolmentId: r.id,
      learnerId: r.student_id,
      academicYearId: r.academic_year_id,
      classSectionId: r.class_section_id,
      gradeLevelId: r.grade_level_id,
    })),
  ].sort(
    (a, b) =>
      a.learnerId.localeCompare(b.learnerId) ||
      a.enrolmentId.localeCompare(b.enrolmentId),
  );
  const pageNo = Math.max(q.page ?? 1, 1);
  const limit = Math.min(Math.max(q.limit ?? MAX_PAGE, 1), MAX_PAGE);
  const slice = <T>(items: T[]) =>
    items.slice((pageNo - 1) * limit, pageNo * limit);
  // Memberships no section can be named for: disclosed, never guessed.
  const unplaced: UnplacedMembership[] = facts.unplaced.filter((m) =>
    live.has(m.learnerId),
  );
  return {
    data: slice(rows),
    unplaced: slice(unplaced),
    meta: {
      page: pageNo,
      limit,
      total: rows.length,
      unplacedTotal: unplaced.length,
      hasMore: pageNo * limit < Math.max(rows.length, unplaced.length),
    },
  };
}
