import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentInTenant } from '../../counseling/counseling.helpers';

/**
 * Cross-tenant FK guard for institution write services. The body student_id is
 * client-supplied and the Prisma DB role bypasses RLS, so a foreign id only
 * needs to exist in SOME tenant; stamping our tenant onto a row that references
 * it would later leak that tenant's student PII through the list include joins.
 * No-ops when the optional id is absent; 404s on a missing/foreign id otherwise.
 */
export async function assertStudentOwned(
  prisma: PrismaService,
  studentId: string | null | undefined,
  tenantId: string,
): Promise<void> {
  if (!studentId) return;
  await assertStudentInTenant(prisma, tenantId, studentId);
}
