import type { PrismaService } from '../prisma/prisma.service';
import {
  assertGdprSubjectOrganizationAuthority,
  type GdprActorContext,
} from './gdpr-subject-organization.guard';

/** Authorize the arbitrary subject before resolving any export material. */
export async function resolveGdprExportStudentIds(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  actor?: GdprActorContext,
): Promise<string[]> {
  if (actor) {
    await assertGdprSubjectOrganizationAuthority(
      prisma,
      userId,
      tenantId,
      actor,
    );
  }
  const studentRecords = await prisma.students.findMany({
    where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
    // INV-TRUTH-004; prisma-scan-allow-unbounded: an identity's own current
    // student rows are inherently bounded (~1). A fixed cap before the export
    // fan-out could silently omit a subject row and every record beneath it.
  });
  return studentRecords.map((student) => student.id);
}
