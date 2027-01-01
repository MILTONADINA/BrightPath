import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ConflictCheckPort } from '../work-leave/work-leave-ports';

/**
 * J097: the recorded relationships between a decider and the person whose leave
 * is decided. Related: an employment complaint between the two (complainant and
 * investigated, either way round), or both guardians of one learner.
 */
async function related(
  db: Prisma.TransactionClient | PrismaService,
  tenantId: string,
  actorUserId: string,
  subjectStaffId: string,
): Promise<boolean | null> {
  const subject = await db.staff.findFirst({
    where: { id: subjectStaffId, tenant_id: tenantId },
    select: { id: true, user_id: true },
  });
  if (!subject) return null;
  const own = await db.staff.findFirst({
    where: { tenant_id: tenantId, user_id: actorUserId },
    select: { id: true },
  });
  if (own) {
    for (const [complainant, investigated] of [
      [own.id, subject.id],
      [subject.id, own.id],
    ]) {
      const cases = await db.employment_investigations.findMany({
        where: { tenant_id: tenantId, staff_id: investigated },
        select: { complaint_id: true },
      });
      const hit = await db.employment_complaints.findFirst({
        where: {
          tenant_id: tenantId,
          complainant_staff_id: complainant,
          id: { in: cases.map((c) => c.complaint_id) },
        },
        select: { id: true },
      });
      if (hit) return true;
    }
  }
  const guardiansOf = (userId: string) =>
    db.guardians.findMany({
      where: { tenant_id: tenantId, user_id: userId },
      select: { id: true },
    });
  const mine = await guardiansOf(actorUserId);
  const theirs = await guardiansOf(subject.user_id);
  if (!mine.length || !theirs.length) return false;
  const learners = await db.student_guardians.findMany({
    where: {
      tenant_id: tenantId,
      guardian_id: { in: mine.map((g) => g.id) },
    },
    select: { student_id: true },
  });
  const shared = await db.student_guardians.findFirst({
    where: {
      tenant_id: tenantId,
      guardian_id: { in: theirs.map((g) => g.id) },
      student_id: { in: learners.map((l) => l.student_id) },
    },
    select: { id: true },
  });
  return shared !== null;
}

/** Only leave is answered; a failed read is "unknown", which refuses. */
export function leaveConflicts(
  db: Prisma.TransactionClient | PrismaService,
): ConflictCheckPort {
  return {
    isConflicted: async (tenantId, actorUserId, subjectStaffId, purpose) => {
      if (purpose !== 'LEAVE_DECISION') return null;
      try {
        return await related(db, tenantId, actorUserId, subjectStaffId);
      } catch {
        return null;
      }
    },
  };
}
