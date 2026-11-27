import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { CommitMarkDto } from './dto/attendance-configured-commit.dto';
import { statusEnablementDbRefusal } from './attendance-status-enablement.helper';

export const COMMIT_SELECT = {
  id: true,
  organization_id: true,
  session_id: true,
  intent_id: true,
  effect_id: true,
  base_roster_version: true,
  policy_version_id: true,
  entry_count: true,
  committed_at: true,
} as const;

export interface CommitView {
  commit_id: string;
  session_id: string;
  intent_id: string;
  effect_id: string;
  base_roster_version: number;
  policy_version_id: string;
  entry_count: number;
  status: 'committed';
  committed_at: string;
}

export interface CommitRow {
  id: string;
  organization_id: string;
  session_id: string;
  intent_id: string;
  effect_id: string;
  base_roster_version: number;
  policy_version_id: string;
  entry_count: number;
  committed_at: Date;
}

export function toCommitView(row: CommitRow): CommitView {
  return {
    commit_id: row.id,
    session_id: row.session_id,
    intent_id: row.intent_id,
    effect_id: row.effect_id,
    base_roster_version: row.base_roster_version,
    policy_version_id: row.policy_version_id,
    entry_count: row.entry_count,
    status: 'committed',
    committed_at: row.committed_at.toISOString(),
  };
}

/** Marks as a sorted learner->status list, so two requests compare by content. */
export function normalizeMarks(
  marks: { learner_id: string; status: string }[],
): string {
  return JSON.stringify(
    [...marks]
      .sort((a, b) => a.learner_id.localeCompare(b.learner_id))
      .map((m) => [m.learner_id, m.status]),
  );
}

/**
 * Does a stored commit match the request that carried this intent? Matching means
 * the same session, base roster, policy and the same marks for the same learners.
 */
export async function sameCommitRequest(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  commit: CommitRow,
  sessionId: string,
  dto: {
    base_roster_version: number;
    policy_version_id: string;
    marks: CommitMarkDto[];
  },
): Promise<boolean> {
  if (
    commit.session_id !== sessionId ||
    commit.base_roster_version !== dto.base_roster_version ||
    commit.policy_version_id !== dto.policy_version_id ||
    commit.entry_count !== dto.marks.length
  ) {
    return false;
  }
  const stored = await prisma.attendance_commit_marks.findMany({
    // prisma-scan-allow-unbounded -- one commit's marks, bounded by entry_count
    // (checked above); the replay must compare the complete aggregate.
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      commit_id: commit.id,
    },
    select: { learner_id: true, status: true },
  });
  return normalizeMarks(stored) === normalizeMarks(dto.marks);
}

/** Map a database refusal from the commit guards to its coded conflict. */
export function commitDbRefusal(error: unknown): DomainException | null {
  const message = error instanceof Error ? error.message : '';
  const enablement = statusEnablementDbRefusal(error);
  if (enablement) return enablement;
  if (message.includes('attendance.roster_conflict')) {
    return new DomainException(
      ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
      'The session roster changed since the marks were taken; reload and review',
    );
  }
  if (message.includes('attendance.policy_conflict')) {
    return new DomainException(
      ErrorCode.ATTENDANCE_POLICY_CONFLICT,
      'The attendance policy changed since the session was opened',
    );
  }
  if (message.includes('attendance.commit_incomplete')) {
    return new DomainException(
      ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE,
      'The commit does not cover exactly the roster with its own marks',
    );
  }
  if (message.includes('attendance.session_committed')) {
    return new DomainException(
      ErrorCode.ATTENDANCE_SESSION_COMMITTED,
      'This session is already committed',
    );
  }
  return null;
}
