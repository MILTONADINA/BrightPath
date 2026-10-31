import type { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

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
          is: {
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
          },
        },
      },
    },
  };
}
