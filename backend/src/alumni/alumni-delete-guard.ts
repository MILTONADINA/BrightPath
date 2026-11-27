import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R10-08 cascade guard for alumni hard-deletes.
 *
 * The `alumni` model has no deleted_at column (hard-delete only) and several of
 * its child FKs are onDelete: Cascade. Most critically, alumni_contributions are
 * donation history (each mapped to a LEGACY_UNVERIFIED contribution family; the
 * typed money and receipt columns are retired and archived in
 * alumni_contributions_legacy_quarantine, feature 44 FR-002) — a bare deleteMany
 * on the parent silently and irreversibly cascade-wipes every donation row.
 *
 * Mirrors academic-delete-guard (R9-10): count tenant-scoped financial
 * dependents and block the delete with a 409 when any exist, so the caller must
 * remove/reassign them first. alumni_employment and alumni_event_registrations
 * are intentionally NOT blockers — like program_courses, they carry no
 * irreversible financial state and are meaningless once the alumnus is gone.
 *
 * Extracted as a typedef-DI helper to keep alumni-records.service.ts under the
 * 200-line backend-service god-file limit.
 */
export async function assertNoAlumniContributionDependents(
  prisma: PrismaService,
  alumniId: string,
  tenantId: string,
): Promise<void> {
  const contributions = await prisma.alumni_contributions.count({
    where: { alumni_id: alumniId, tenant_id: tenantId },
  });
  if (contributions > 0) {
    throw new ConflictException(
      `Cannot delete alumni: ${contributions} financial contribution ` +
        `record(s) reference this alumnus. Remove or reassign those donations ` +
        `first to preserve financial history.`,
    );
  }
}

/** Database-backed final guard for a contribution racing the friendly count. */
export async function deleteAlumniWithoutContributions(
  prisma: PrismaService,
  alumniId: string,
  tenantId: string,
) {
  try {
    return await prisma.alumni.deleteMany({
      where: { id: alumniId, tenant_id: tenantId },
    });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2003') {
      throw new ConflictException(
        'Cannot delete alumni: a financial contribution now references this alumnus.',
      );
    }
    throw error;
  }
}
