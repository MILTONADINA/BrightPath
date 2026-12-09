import type { PrismaService } from '../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';
import { assertErasedSubjectReceiptAuthority } from './gdpr-erased-subject-authority.helper';
import {
  assertGdprSubjectOrganizationAuthority,
  type GdprActorContext,
} from './gdpr-subject-organization.guard';

/** Authorize the arbitrary subject before resolving any export material. */
export async function resolveGdprExportSubject(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  actor?: GdprActorContext,
): Promise<{ studentIds: string[]; receiptOnly: boolean }> {
  if (actor) {
    try {
      await assertGdprSubjectOrganizationAuthority(
        prisma,
        userId,
        tenantId,
        actor,
      );
    } catch (error) {
      if (!(error instanceof NotFoundException)) throw error;
      await assertErasedSubjectReceiptAuthority(
        prisma,
        userId,
        tenantId,
        actor,
      );
      // Never recover anonymized learner ids or expose their retained content.
      return { studentIds: [], receiptOnly: true };
    }
  }
  const studentRecords = await prisma.students.findMany({
    where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
    // INV-TRUTH-004; prisma-scan-allow-unbounded: an identity's own current
    // student rows are inherently bounded (~1). A fixed cap before the export
    // fan-out could silently omit a subject row and every record beneath it.
  });
  return {
    studentIds: studentRecords.map((student) => student.id),
    receiptOnly: false,
  };
}
