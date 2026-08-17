import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { deleteParentWithLockedGuard } from '../../common/locked-parent-delete.helper';
import { assertClubHasNoMembers } from './jss-clubs-delete-guard';

/**
 * R72 (locked): hard-delete a club only while it has no memberships, holding the
 * club row locked across BOTH the membership check and the delete.
 *
 * The previous shape counted memberships on `this.prisma` and then deleted in a
 * second statement. `club_memberships.club_id` is `onDelete: Cascade`
 * (prisma/schema.prisma), so a membership committed between the count and the
 * delete was never counted and was then cascade-erased — both requests reported
 * success and the lost student club-membership row was logged nowhere.
 *
 * Extracted to a helper because JssClubsService is at the 200-line service cap.
 */
export function deleteClubLocked(
  prisma: PrismaService,
  clubId: string,
  tenantId: string,
) {
  return deleteParentWithLockedGuard(
    prisma,
    'student_clubs',
    clubId,
    tenantId,
    () => new NotFoundException('Club not found'),
    async (tx) => {
      // The guard reads only `club_memberships.count`, which the transaction
      // client exposes; the cast mirrors the existing in-repo precedent at
      // grades/grades-assessment-publish-authz.helper.ts. Running it on `tx`
      // (not `prisma`) is the whole point — a count outside the lock fixes
      // nothing. Message/exception type are unchanged.
      await assertClubHasNoMembers(
        tx as unknown as PrismaService,
        clubId,
        tenantId,
      );
      return tx.student_clubs.deleteMany({
        where: { id: clubId, tenant_id: tenantId },
      });
    },
  );
}
