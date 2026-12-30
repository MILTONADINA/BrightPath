import { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from './enrollment-status';

/**
 * INV-TENANCY-013 allowlist parity: the by-profile read returns an explicit
 * scalar allowlist, never a bare `include`, so legacy `students.notes` cannot
 * escape. It is every students scalar except `notes`, which the detail read
 * also excludes (student-detail-select.ts). Medical text stays behind
 * /medical-records.
 */
export const STUDENT_BY_PROFILE_SCALARS = {
  id: true,
  tenant_id: true,
  organization_id: true,
  admission_number: true,
  first_name: true,
  middle_name: true,
  last_name: true,
  preferred_name: true,
  date_of_birth: true,
  gender: true,
  nationality: true,
  national_id: true,
  photo_url: true,
  current_status: true,
  enrollment_date: true,
  graduation_date: true,
  withdrawal_date: true,
  withdrawal_reason: true,
  special_needs: true,
  created_at: true,
  updated_at: true,
  deleted_at: true,
  guardian_email: true,
  guardian_name: true,
  guardian_phone: true,
  guardian_relationship: true,
  profile_id: true,
} satisfies Prisma.studentsSelect;

export function studentByProfileSelect(tenantId: string) {
  return {
    ...STUDENT_BY_PROFILE_SCALARS,
    student_enrollments: {
      where: {
        status: { in: ENROLLED_STATUSES },
        deleted_at: null,
        tenant_id: tenantId,
        class_sections: {
          is: {
            tenant_id: tenantId,
            classes: { is: { tenant_id: tenantId } },
            grade_levels: { is: { tenant_id: tenantId } },
          },
        },
      },
      include: {
        class_sections: { include: { classes: true, grade_levels: true } },
      },
    },
  } satisfies Prisma.studentsSelect;
}
