import type { Prisma } from '@prisma/client';
import {
  rosterCounts,
  schoolsOfSections,
} from '../enrolment-read/membership-roster.helper';
import type { MembershipReader } from '../enrolment-read/membership-store';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

/**
 * Feature 96 FR-019: the number each section's capacity is judged against,
 * placed members included. The school comes from the section's class; each
 * school's memberships are read once.
 */
export async function enrolledInSections(
  tx: MembershipReader &
    Pick<Prisma.TransactionClient, 'student_enrollments'>,
  tenantId: string,
  sectionIds: readonly string[],
): Promise<Map<string, number>> {
  const schools = await schoolsOfSections(tx, tenantId, sectionIds);
  const bySchool = new Map<string, string[]>();
  const counts = new Map<string, number>();
  for (const sectionId of sectionIds) {
    const organizationId = schools.get(sectionId);
    if (organizationId) {
      const atSchool = bySchool.get(organizationId) ?? [];
      atSchool.push(sectionId);
      bySchool.set(organizationId, atSchool);
      continue;
    }
    counts.set(
      sectionId,
      await tx.student_enrollments.count({
        where: {
          deleted_at: null,
          class_section_id: sectionId,
          status: { in: ENROLLED_STATUSES },
          tenant_id: tenantId,
        },
      }),
    );
  }
  for (const [organizationId, atSchool] of bySchool) {
    const scope = { tenantId, organizationId };
    for (const [id, count] of await rosterCounts(tx, scope, atSchool)) {
      counts.set(id, count);
    }
  }
  return counts;
}
