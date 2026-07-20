import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * R72: block a HARD delete of a club while it still has members.
 * club_memberships.club_id is onDelete:Cascade, so a bare deleteMany silently
 * and permanently wipes every membership row (student_id, role, joined/left
 * dates, is_active, academic_year_id) — real student club-membership history.
 * Mirrors the block-if-referenced convention every sibling delete uses.
 */
export async function assertClubHasNoMembers(
  prisma: PrismaService,
  clubId: string,
  tenantId: string,
): Promise<void> {
  const members = await prisma.club_memberships.count({
    where: { club_id: clubId, tenant_id: tenantId },
  });
  if (members > 0) {
    throw new ConflictException(
      `Cannot delete club: ${members} membership record(s) reference it. Remove those first.`,
    );
  }
}
