/**
 * Feature 96 FR-016.b: what the enrolment lists add to their own stored-row
 * query. Placed memberships are listed as `enrolled` rows; a stored row that
 * still says enrolled for a learner-year the membership store owns (withdrawn
 * included) is left out. No stored row is changed.
 */
import type { Prisma } from '@prisma/client';
import {
  liveLearnerIds,
  loadMembershipFacts,
  type PlacedMembership,
  type SupersededYear,
} from '../enrolment-read/membership-facts.helper';
import { schoolOfClass } from '../enrolment-read/membership-roster.helper';
import {
  hasMembershipStore,
  type MembershipReader,
  type MembershipStore,
} from '../enrolment-read/membership-store';
import { supersededClauses } from '../enrolment-read/superseded.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  CLASS_SECTION_REF_SELECT,
  STUDENT_REF_SELECT,
} from './enrollments-list-selects';

export type RecordKind = 'membership' | 'enrolment';

const MEMBERSHIP: RecordKind = 'membership';
const ENROLMENT: RecordKind = 'enrolment';

export interface MemberListQuery {
  tenantId: string;
  /** The reader's student predicate; a member outside it is never listed. */
  readScope: Prisma.studentsWhereInput;
  classSectionId?: string;
  academicYearId?: string;
  studentId?: string;
  status?: string;
}

/** The school of the list's section or learner; else every school with members. */
async function schoolsOf(db: MembershipStore, q: MemberListQuery) {
  if (q.classSectionId) {
    const section = await db.class_sections.findFirst({
      where: { id: q.classSectionId, tenant_id: q.tenantId },
      select: { class_id: true },
    });
    const school = section?.class_id
      ? await schoolOfClass(db, q.tenantId, section.class_id)
      : null;
    return school ? [school] : [];
  }
  if (q.studentId) {
    const student = await db.students.findFirst({
      where: { id: q.studentId, tenant_id: q.tenantId },
      select: { organization_id: true },
    });
    return student ? [student.organization_id] : [];
  }
  const rows = await db.enrolment_memberships.findMany({
    // prisma-scan-allow-unbounded -- one row per school of the tenant.
    where: { tenant_id: q.tenantId },
    select: { organization_id: true },
    distinct: ['organization_id'],
  });
  return rows.map((r) => r.organization_id);
}

async function memberRows(
  db: MembershipStore,
  q: MemberListQuery,
  placed: PlacedMembership[],
) {
  if (placed.length === 0) return [];
  const learnerIds = [...new Set(placed.map((m) => m.learnerId))];
  const students = await db.students.findMany({
    where: {
      tenant_id: q.tenantId,
      deleted_at: null,
      id: { in: learnerIds },
      AND: [q.readScope],
    },
    select: {
      ...STUDENT_REF_SELECT,
      profiles: { select: { full_name: true } },
    },
    take: learnerIds.length,
  });
  const sectionIds = [...new Set(placed.map((m) => m.classSectionId))];
  const sections = await db.class_sections.findMany({
    where: { tenant_id: q.tenantId, id: { in: sectionIds } },
    select: CLASS_SECTION_REF_SELECT,
    take: sectionIds.length,
  });
  const yearIds = [...new Set(placed.map((m) => m.academicYearId))];
  const years = await db.academic_years.findMany({
    where: { tenant_id: q.tenantId, id: { in: yearIds } },
    select: { id: true, name: true, start_date: true, end_date: true },
    take: yearIds.length,
  });
  const studentOf = new Map(students.map((s) => [s.id, s]));
  const sectionOf = new Map(sections.map((s) => [s.id, s]));
  const yearOf = new Map(years.map((y) => [y.id, y]));
  return placed
    .flatMap((m) => {
      const student = studentOf.get(m.learnerId);
      const section = sectionOf.get(m.classSectionId);
      const year = yearOf.get(m.academicYearId);
      if (!student || !section || !year) return [];
      return [
        {
          id: m.membershipId,
          record_kind: MEMBERSHIP,
          tenant_id: q.tenantId,
          student_id: m.learnerId,
          academic_year_id: m.academicYearId,
          term_id: null,
          grade_level_id: m.gradeLevelId,
          class_section_id: m.classSectionId,
          status: 'enrolled',
          enrollment_date: m.effectiveFrom,
          completion_date: null,
          promoted_to: null,
          transfer_details: null,
          created_at: m.effectiveFrom,
          updated_at: m.effectiveFrom,
          deleted_at: null,
          students: student,
          class_sections: section,
          academic_years: year,
        },
      ];
    })
    .sort(
      (a, b) =>
        b.enrollment_date.getTime() - a.enrollment_date.getTime() ||
        b.id.localeCompare(a.id),
    );
}

export type MemberListRow = Awaited<ReturnType<typeof memberRows>>[number];

/**
 * `rows` are the members of this list; `notOwned` is added to the stored-row
 * query. With no membership in play both are empty and the query is unchanged.
 */
export async function membershipList(
  db: MembershipReader,
  q: MemberListQuery,
): Promise<{
  rows: MemberListRow[];
  notOwned: Prisma.student_enrollmentsWhereInput[];
}> {
  if (!hasMembershipStore(db)) return { rows: [], notOwned: [] };
  const superseded: SupersededYear[] = [];
  const placed: PlacedMembership[] = [];
  for (const organizationId of await schoolsOf(db, q)) {
    const facts = await loadMembershipFacts(db, {
      tenantId: q.tenantId,
      organizationId,
      ...(q.studentId ? { learnerIds: [q.studentId] } : {}),
    });
    superseded.push(...facts.superseded);
    // A member who is no longer a live pupil of that school is not listed.
    const live = await liveLearnerIds(
      db,
      { tenantId: q.tenantId, organizationId },
      facts.placed.map((m) => m.learnerId),
    );
    placed.push(...facts.placed.filter((m) => live.has(m.learnerId)));
  }
  const listsEnrolled = !q.status || ENROLLED_STATUSES.includes(q.status);
  const wanted = placed.filter(
    (m) =>
      (!q.classSectionId || m.classSectionId === q.classSectionId) &&
      (!q.academicYearId || m.academicYearId === q.academicYearId),
  );
  return {
    rows: listsEnrolled ? await memberRows(db, q, wanted) : [],
    notOwned: superseded.length
      ? [
          {
            NOT: {
              status: { in: ENROLLED_STATUSES },
              OR: supersededClauses(superseded),
            },
          },
        ]
      : [],
  };
}

/**
 * What a listed row is (FR-016.b): its `id` serves only that kind's actions.
 * A membership is ended by the withdrawal path; a stored row has its own.
 */
export function asEnrolment<T>(stored: T[]) {
  return stored.map((row) => ({ ...row, record_kind: ENROLMENT }));
}

/** The stored-row predicate; absent when the store owns nothing here. */
export function andNotOwned(members: {
  notOwned: Prisma.student_enrollmentsWhereInput[];
}): { AND?: Prisma.student_enrollmentsWhereInput[] } {
  return members.notOwned.length ? { AND: members.notOwned } : {};
}

/** Members come first: what of the page they fill, and what the query reads. */
export function splitWindow<T>(members: T[], skip: number, take: number) {
  const rows = members.slice(skip, skip + take);
  return {
    rows,
    skip: Math.max(skip - members.length, 0),
    take: take - rows.length,
  };
}
