import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  COMMIT_SELECT,
  toCommitView,
  type CommitView,
} from './attendance-configured-commit.helper';
import {
  readScopedSession,
  type AttendanceReadAuthority,
} from './attendance-configured-session-read.helper';
import { pageOf, type CursorPage } from './attendance-page.helper';
import {
  decodeListCursorId,
  encodeListCursor,
  type ListCursorBinding,
} from '../common/bound-list-cursor.helper';
import type { CommittedSessionQueryDto } from './dto/attendance-commit-read.dto';

/** One committed learner mark with the version a correction must name as its base. */
export interface CommittedMarkVersion {
  learner_id: string;
  committed_status: string;
  current_status: string;
  /** 1 = the commit mark itself; n = correction n (BP-ATTENDANCE-CORRECT-001 base_version_no). */
  version_no: number;
  /** Every version, oldest first; present only when the caller asked for the history. */
  versions?: CommittedMarkHistoryEntry[];
}

export interface CommittedMarkHistoryEntry {
  version_no: number;
  status: string;
  recorded_at: string;
}

export interface CommittedSessionView extends CommitView {
  marks: CursorPage<CommittedMarkVersion>;
}

/**
 * The committed aggregate of one session (feature-31 FR-010; feature-01 attendance
 * correction): its commit_id and, per learner, the current version_no a correction
 * must quote as base_version_no. The session is resolved inside the caller's tenant
 * AND granted schools AND cohort authority (readScopedSession); every later query
 * carries tenant_id and the session's own organization_id (service_role bypasses RLS).
 * Read-only: nothing here writes or rebases a correction.
 */
export async function readCommittedSession(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  authority: AttendanceReadAuthority,
  sessionId: string,
  query: CommittedSessionQueryDto,
): Promise<CommittedSessionView> {
  const session = await readScopedSession(
    prisma,
    actorId,
    tenantId,
    authority,
    sessionId,
  );
  const organizationId = session.organization_id;
  const commit = await prisma.attendance_commits.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      session_id: session.id,
    },
    select: COMMIT_SELECT,
  });
  if (!commit) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_COMMIT_NOT_FOUND,
      'This session has no committed register',
    );
  }
  const limit = Math.min(Math.max(query.limit ?? 50, 1), 100);
  const binding: ListCursorBinding & { keyKind: 'id' } = {
    endpoint: 'GET /attendance/configured-sessions/:id/commit',
    keyKind: 'id',
    tenantId,
    schoolIds: [organizationId],
    filter: {
      sessionId,
      actorId,
      includeHistory: query.include_history ?? false,
      order: 'learner_id:asc',
    },
  };
  const cursor = decodeListCursorId(query.after, binding);
  const marks = await prisma.attendance_commit_marks.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      commit_id: commit.id,
      ...(cursor ? { learner_id: { gt: cursor } } : {}),
    },
    select: { learner_id: true, status: true },
    orderBy: { learner_id: 'asc' },
    take: limit + 1,
  });
  const page = pageOf(marks, limit, (m) =>
    encodeListCursor(m.learner_id, binding),
  );
  const corrections = await correctionsByLearner(
    prisma,
    tenantId,
    organizationId,
    commit.id,
    page.data.map((m) => m.learner_id),
  );
  return {
    ...toCommitView(commit),
    marks: {
      ...page,
      data: page.data.map((m) => {
        const history = corrections.get(m.learner_id) ?? [];
        const corrected = history[history.length - 1];
        return {
          learner_id: m.learner_id,
          committed_status: m.status,
          current_status: corrected?.status ?? m.status,
          version_no: corrected?.version_no ?? 1,
          ...(query.include_history === true
            ? {
                versions: [
                  {
                    version_no: 1,
                    status: m.status,
                    recorded_at: commit.committed_at.toISOString(),
                  },
                  ...history.map((v) => ({
                    version_no: v.version_no,
                    status: v.status,
                    recorded_at: v.corrected_at.toISOString(),
                  })),
                ],
              }
            : {}),
        };
      }),
    },
  };
}

interface CorrectionVersion {
  version_no: number;
  status: string;
  corrected_at: Date;
}

/** Each listed learner's corrections, oldest version first. */
async function correctionsByLearner(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  commitId: string,
  learnerIds: string[],
): Promise<Map<string, CorrectionVersion[]>> {
  const byLearner = new Map<string, CorrectionVersion[]>();
  if (learnerIds.length === 0) return byLearner;
  const rows = await prisma.attendance_corrections.findMany({
    // prisma-scan-allow-unbounded -- bounded by one page of learner ids (<= 100);
    // versions are append-only and ordered below.
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      commit_id: commitId,
      learner_id: { in: learnerIds },
    },
    select: {
      learner_id: true,
      version_no: true,
      status: true,
      corrected_at: true,
    },
  });
  for (const row of rows) {
    const list = byLearner.get(row.learner_id) ?? [];
    list.push(row);
    byLearner.set(row.learner_id, list);
  }
  for (const list of byLearner.values()) {
    list.sort((a, b) => a.version_no - b.version_no);
  }
  return byLearner;
}
