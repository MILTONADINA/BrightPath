import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { CommitMarkDto } from './dto/attendance-configured-commit.dto';

/**
 * Every roster learner is marked exactly once, and no other learner is. A
 * missing, duplicated or foreign learner is an incomplete aggregate (FR-006).
 */
export function assertCompleteMarks(
  roster: string[],
  marks: Pick<CommitMarkDto, 'learner_id'>[],
): void {
  const rosterSet = new Set(roster);
  const seen = new Set<string>();
  for (const mark of marks) {
    if (seen.has(mark.learner_id) || !rosterSet.has(mark.learner_id)) {
      throw incomplete();
    }
    seen.add(mark.learner_id);
  }
  if (seen.size !== rosterSet.size) throw incomplete();
}

function incomplete(): DomainException {
  return new DomainException(
    ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE,
    'The commit must mark every roster learner exactly once',
  );
}

/** Roster learner ids of one session, in the session's own tenant and school. */
export async function loadRosterLearnerIds(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  sessionId: string,
): Promise<string[]> {
  const marks = await prisma.attendance_session_marks.findMany({
    // prisma-scan-allow-unbounded -- the commit must cover the complete roster;
    // a page here would let a commit silently omit learners.
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      session_id: sessionId,
    },
    select: { learner_id: true },
  });
  return marks.map((m) => m.learner_id);
}
