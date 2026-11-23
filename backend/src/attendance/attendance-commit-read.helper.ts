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
import type { ConfiguredRosterQueryDto } from './dto/attendance-configured-session.dto';

/** One committed learner mark with the version a correction must name as its base. */
export interface CommittedMarkVersion {
  learner_id: string;
  committed_status: string;
  current_status: string;
  /** 1 = the commit mark itself; n = correction n (BP-ATTENDANCE-CORRECT-001 base_version_no). */
  version_no: number;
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
  query: ConfiguredRosterQueryDto,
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
  const limit = query.limit ?? 50;
  const marks = await prisma.attendance_commit_marks.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      commit_id: commit.id,
      ...(query.after ? { learner_id: { gt: query.after } } : {}),
    },
    select: { learner_id: true, status: true },
    orderBy: { learner_id: 'asc' },
    take: limit + 1,
  });
  const page = pageOf(marks, limit, (m) => m.learner_id);
  const latest = await latestCorrections(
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
        const corrected = latest.get(m.learner_id);
        return {
          learner_id: m.learner_id,
          committed_status: m.status,
          current_status: corrected?.status ?? m.status,
          version_no: corrected?.version_no ?? 1,
        };
      }),
    },
  };
}

async function latestCorrections(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  commitId: string,
  learnerIds: string[],
): Promise<Map<string, { version_no: number; status: string }>> {
  const latest = new Map<string, { version_no: number; status: string }>();
  if (learnerIds.length === 0) return latest;
  const rows = await prisma.attendance_corrections.findMany({
    // prisma-scan-allow-unbounded -- bounded by one page of learner ids (<= 100);
    // the latest version per learner is chosen below.
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      commit_id: commitId,
      learner_id: { in: learnerIds },
    },
    select: { learner_id: true, version_no: true, status: true },
  });
  for (const row of rows) {
    const seen = latest.get(row.learner_id);
    if (!seen || row.version_no > seen.version_no) {
      latest.set(row.learner_id, {
        version_no: row.version_no,
        status: row.status,
      });
    }
  }
  return latest;
}
