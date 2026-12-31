/**
 * Feature 96 FR-015, "current enrolments" of a learner, a class section or a
 * school: the memberships in force, else the stored legacy row of a learner-year
 * the membership store does not own. A learner is returned from one store.
 */
import { canonicalId } from '../common/validation/canonical-uuid';
import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../common/complete-read.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  liveLearnerIds,
  loadMembershipFacts,
  type MembershipFacts,
  type UnplacedMembership,
} from './membership-facts.helper';
import {
  hasMembershipStore,
  type MembershipReader,
  type SchoolScope,
} from './membership-store';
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
          (!q.classSectionId ||
            m.classSectionId === canonicalId(q.classSectionId)),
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

export interface LearnerYearEnrolment {
  /** The enrolment in force for the year, from one store; null when none. */
  current: {
    source: 'membership' | 'legacy';
    enrolmentId: string;
    /** Null for a membership whose cohort has no published section. */
    classSectionId: string | null;
  } | null;
  /**
   * The membership store has a membership of this year, in force or ended. A
   * stored legacy row of the year must not be written: FR-015 would hide it.
   */
  heldByMembership: boolean;
}

/**
 * Feature 96 FR-015/FR-020: one learner's enrolment of one academic year at one
 * school. A withdrawn membership wins over a legacy row that still says enrolled.
 */
export async function currentEnrolmentOfLearner(
  db: CurrentEnrolmentsDb,
  q: SchoolScope,
  learnerId: string,
  academicYearId: string,
): Promise<LearnerYearEnrolment> {
  const facts = await loadMembershipFacts(db, {
    tenantId: q.tenantId,
    organizationId: q.organizationId,
    learnerIds: [learnerId],
  });
  const year = canonicalId(academicYearId);
  const ofYear = <T extends { academicYearId: string }>(rows: T[]) =>
    rows.find((row) => row.academicYearId === year);
  const placed = ofYear(facts.placed);
  const unplaced = ofYear(facts.unplaced);
  const inForce = placed ?? unplaced;
  if (inForce) {
    return {
      current: {
        source: 'membership',
        enrolmentId: inForce.membershipId,
        classSectionId: placed?.classSectionId ?? null,
      },
      heldByMembership: true,
    };
  }
  if (ofYear(facts.superseded)) {
    return { current: null, heldByMembership: true };
  }
  const row = await db.student_enrollments.findFirst({
    where: {
      tenant_id: q.tenantId,
      student_id: learnerId,
      academic_year_id: academicYearId,
      deleted_at: null,
      status: { in: ENROLLED_STATUSES },
      students: {
        tenant_id: q.tenantId,
        organization_id: q.organizationId,
      },
    },
    select: { id: true, class_section_id: true },
  });
  return {
    current: row
      ? {
          source: 'legacy',
          enrolmentId: row.id,
          classSectionId: row.class_section_id,
        }
      : null,
    heldByMembership: false,
  };
}

/** What the store says about these learners, each read at its own school. */
async function factsBySchool(
  db: MembershipReader,
  tenantId: string,
  learnerIds: readonly string[],
): Promise<MembershipFacts[]> {
  if (!hasMembershipStore(db) || learnerIds.length === 0) return [];
  const ids = [...new Set(learnerIds)];
  const learners = await db.students.findMany({
    where: { tenant_id: tenantId, id: { in: ids } },
    select: { id: true, organization_id: true },
    take: ids.length,
  });
  const bySchool = new Map<string, string[]>();
  for (const learner of learners) {
    const atSchool = bySchool.get(learner.organization_id) ?? [];
    atSchool.push(learner.id);
    bySchool.set(learner.organization_id, atSchool);
  }
  const facts: MembershipFacts[] = [];
  for (const [organizationId, atSchool] of bySchool) {
    facts.push(
      await loadMembershipFacts(db, {
        tenantId,
        organizationId,
        learnerIds: atSchool,
      }),
    );
  }
  return facts;
}

const learnersOfYear = (
  rows: readonly { learnerId: string; academicYearId: string }[],
  academicYearId: string,
) =>
  new Set(
    rows
      .filter((row) => row.academicYearId === canonicalId(academicYearId))
      .map((row) => row.learnerId),
  );

/**
 * The same question for many learners of one year (FR-020): which of them the
 * membership store holds, in force (placed or not yet placed) or ended.
 */
export async function learnersHeldByMembership(
  db: MembershipReader,
  tenantId: string,
  academicYearId: string,
  learnerIds: readonly string[],
): Promise<Set<string>> {
  const facts = await factsBySchool(db, tenantId, learnerIds);
  return learnersOfYear(
    facts.flatMap((f) => [...f.placed, ...f.unplaced, ...f.superseded]),
    academicYearId,
  );
}

/** Of those, the ones whose memberships of the year have all ended. */
export async function learnersWithdrawnInYear(
  db: MembershipReader,
  tenantId: string,
  academicYearId: string,
  learnerIds: readonly string[],
): Promise<Set<string>> {
  const facts = await factsBySchool(db, tenantId, learnerIds);
  return learnersOfYear(
    facts.flatMap((f) => f.withdrawn),
    academicYearId,
  );
}
