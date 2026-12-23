import type { Prisma } from '@prisma/client';
import {
  rosterCounts,
  schoolsOfSections,
} from '../enrolment-read/membership-roster.helper';
import type { MembershipReader } from '../enrolment-read/membership-store';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

/**
 * Feature 96 FR-017: the number a section's capacity is judged against, placed
 * members included. The school comes from the section's class.
 */
export async function enrolledInSection(
  tx: MembershipReader &
    Pick<Prisma.TransactionClient, 'student_enrollments'>,
  tenantId: string,
  sectionId: string,
): Promise<number> {
  const schools = await schoolsOfSections(tx, tenantId, [sectionId]);
  const organizationId = schools.get(sectionId);
  if (!organizationId) {
    return tx.student_enrollments.count({
      where: {
        deleted_at: null,
        class_section_id: sectionId,
        status: { in: ENROLLED_STATUSES },
        tenant_id: tenantId,
      },
    });
  }
  const counts = await rosterCounts(tx, { tenantId, organizationId }, [
    sectionId,
  ]);
  return counts.get(sectionId) ?? 0;
}
