import type { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { membershipRoster } from '../enrolment-read/membership-roster.helper';
import {
  hasMembershipStore,
  type MembershipReader,
  type MembershipStore,
} from '../enrolment-read/membership-store';

/**
 * The enrolment-side of `teacherTeachesStudent`: enrolled in the CURRENT
 * academic year in a section the staff member is class teacher of, or holds an
 * active current-year timetable assignment in. The ONE statement of the
 * teaching relationship as a query predicate: the by-id read
 * (`teacherTeachesStudent`) and every list/aggregate
 * (`studentListScopeWhere`) use it, so they cannot diverge.
 */
export function taughtByStaff(
  tenantId: string,
  staffId: string,
  organizationId: string,
): Prisma.studentsWhereInput {
  const currentYear = { is: { tenant_id: tenantId, is_current: true } };
  return {
    organization_id: organizationId,
    student_enrollments: {
      some: {
        tenant_id: tenantId,
        deleted_at: null,
        status: { in: ENROLLED_STATUSES },
        academic_years: currentYear,
        class_sections: {
          is: sectionHeldBy(tenantId, staffId, organizationId),
        },
      },
    },
  };
}

/** A current-year section the staff member is class teacher of or timetabled in. */
function sectionHeldBy(
  tenantId: string,
  staffId: string,
  organizationId: string,
): Prisma.class_sectionsWhereInput {
  const currentYear = { is: { tenant_id: tenantId, is_current: true } };
  return {
    tenant_id: tenantId,
    // The section's own year must be current too (as in
    // `teacherTeachesSection`): a section of a closed year grants nothing.
    academic_years: currentYear,
    OR: [
      { class_teacher_id: staffId },
      {
        timetable_entries: {
          some: {
            tenant_id: tenantId,
            teacher_id: staffId,
            timetables: {
              is: {
                tenant_id: tenantId,
                organization_id: organizationId,
                is_active: true,
                academic_years: currentYear,
              },
            },
          },
        },
      },
    ],
  };
}

/** Members placed this year in a section the staff member holds. */
async function membersTaught(
  db: MembershipStore,
  tenantId: string,
  staffId: string,
  organizationId: string,
  learnerIds?: readonly string[],
) {
  const years = await db.academic_years.findMany({
    where: { tenant_id: tenantId, is_current: true },
    select: { id: true },
    take: 100,
  });
  const current = new Set(years.map((y) => y.id));
  const roster = await membershipRoster(
    db,
    { tenantId, organizationId, ...(learnerIds ? { learnerIds } : {}) },
    (m) => current.has(m.academicYearId),
  );
  const sectionIds = [...new Set(roster.placed.map((m) => m.classSectionId))];
  const held = sectionIds.length
    ? await db.class_sections.findMany({
        where: {
          AND: [
            sectionHeldBy(tenantId, staffId, organizationId),
            { id: { in: sectionIds } },
          ],
        },
        select: { id: true },
        take: sectionIds.length,
      })
    : [];
  const mine = new Set(held.map((s) => s.id));
  return {
    /** Learners whose current-year legacy row is no longer read. */
    superseded: roster.superseded
      .filter((s) => current.has(s.academicYearId))
      .map((s) => s.learnerId),
    taught: roster.placed
      .filter((m) => mine.has(m.classSectionId))
      .map((m) => m.learnerId),
  };
}

/**
 * Feature 96 FR-016: `taughtByStaff` plus memberships. With no membership of the
 * current year the predicate is exactly `taughtByStaff`.
 */
export async function taughtByStaffWithMembers(
  db: MembershipReader,
  tenantId: string,
  staffId: string,
  organizationId: string,
  learnerIds?: readonly string[],
): Promise<Prisma.studentsWhereInput> {
  const legacy = taughtByStaff(tenantId, staffId, organizationId);
  if (!hasMembershipStore(db)) return legacy;
  const members = await membersTaught(
    db,
    tenantId,
    staffId,
    organizationId,
    learnerIds,
  );
  if (members.superseded.length === 0) return legacy;
  return {
    OR: [
      { AND: [legacy, { id: { notIn: members.superseded } }] },
      { organization_id: organizationId, id: { in: members.taught } },
    ],
  };
}
