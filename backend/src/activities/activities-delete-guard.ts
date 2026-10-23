import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * R72: block a HARD delete of an extra-curricular activity while it still has
 * dependents. activity_participation.activity_id and activity_sessions.activity_id
 * are both onDelete:Cascade, so a bare deleteMany silently and permanently wipes
 * every student's participation record (per-academic-year status/role, joined/
 * left dates) and all session/attendance-taken history — none of which an admin
 * deleting "the activity" intends to erase. Mirrors the block-if-referenced
 * convention every sibling delete uses (grade-levels/subjects/courses/dormitories).
 */
export async function assertActivityHasNoDependents(
  prisma: Pick<
    Prisma.TransactionClient,
    'activity_participation' | 'activity_sessions'
  >,
  id: string,
  tenantId: string,
): Promise<void> {
  const [participants, sessions] = await Promise.all([
    prisma.activity_participation.count({
      where: { activity_id: id, tenant_id: tenantId },
    }),
    prisma.activity_sessions.count({
      where: { activity_id: id, tenant_id: tenantId },
    }),
  ]);
  if (participants + sessions > 0) {
    throw new ConflictException(
      `Cannot delete activity: ${participants} participation and ${sessions} session record(s) reference it. Remove those first.`,
    );
  }
}
