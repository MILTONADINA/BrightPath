import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { resolveTenantTimezone } from '../../common/tenant-timezone.util';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ProjectionSourceRow } from '../../reports/network-projection.helper';
import type {
  ReportProjectionDefinition,
  ReportSourceQuery,
} from '../../reports/report-projection.registry';

/**
 * BP-REPORT-VIEW-001 (feature 37 FR-011/FR-012) carrying the attendance
 * content rules of feature 31 FR-013/FR-014 (BP-ATTENDANCE-PROJECTION-001):
 * one row per attendance session (register) in the caller's granted schools,
 * with raw, labelled per-status counts of its CURRENT marks (commit mark,
 * superseded by the latest appended correction), never a learner identity.
 *
 * - UNMARKED never counts as absence: rostered learners without a committed
 *   mark are reported as `unmarked`, outside `counted_marks`.
 * - No attendance rate is computed: which statuses count as attended in
 *   reports is a school policy value that LB-07 leaves OPEN, so the row says
 *   `attended_rate: NOT_COMPUTED` (feature 63: staff reports use raw, labelled
 *   counts under BP-REPORT-VIEW-001 only).
 * - Every query carries tenant_id AND the granted organization ids AND the
 *   as-of bound (service_role bypasses RLS); the session ids of the page bind
 *   the child reads.
 */
export const ATTENDANCE_DAILY_PROJECTION = 'attendance-daily';
export const ATTENDANCE_DAILY_MAX_MARKS = 20_000;

const STANDARD_STATUSES = ['PRESENT', 'ABSENT', 'EXCUSED'] as const;

type SessionRow = {
  id: string;
  tenant_id: string;
  organization_id: string;
  cohort_id: string;
  session_date: Date;
  configured_session_id: string;
  policy_version_id: string;
};
type CommitRow = { id: string; session_id: string; policy_version_id: string };
type MarkRow = { session_id: string; learner_id: string; status: string };
type CorrectionRow = {
  commit_id: string;
  learner_id: string;
  status: string;
  policy_version_id: string;
};

function sizeExceeded(): DomainException {
  return new DomainException(
    ErrorCode.ATTENDANCE_PROJECTION_SIZE_EXCEEDED,
    'The report page exceeds its size bound; request a smaller page',
  );
}

function bounded<T>(rows: T[]): T[] {
  if (rows.length > ATTENDANCE_DAILY_MAX_MARKS) throw sizeExceeded();
  return rows;
}

export async function readAttendanceDailySource(
  prisma: PrismaService,
  query: ReportSourceQuery,
): Promise<ProjectionSourceRow[]> {
  if (query.organizationIds.length === 0) return [];
  const scope = {
    tenant_id: query.tenantId,
    organization_id: { in: query.organizationIds },
  };
  const sessions: SessionRow[] = await prisma.attendance_sessions.findMany({
    where: {
      ...scope,
      opened_at: { lte: query.asOf },
      ...(query.seekId ? { id: { gte: query.seekId } } : {}),
    },
    select: {
      id: true,
      tenant_id: true,
      organization_id: true,
      cohort_id: true,
      session_date: true,
      configured_session_id: true,
      policy_version_id: true,
    },
    orderBy: { id: 'asc' },
    take: query.take,
  });
  if (sessions.length === 0) return [];
  const sessionIds = sessions.map((s) => s.id);
  const rostered = bounded(
    await prisma.attendance_session_marks.findMany({
      where: { ...scope, session_id: { in: sessionIds } },
      select: { session_id: true, learner_id: true },
      take: ATTENDANCE_DAILY_MAX_MARKS + 1,
    }),
  );
  const commits: CommitRow[] = await prisma.attendance_commits.findMany({
    where: {
      ...scope,
      session_id: { in: sessionIds },
      committed_at: { lte: query.asOf },
    },
    select: { id: true, session_id: true, policy_version_id: true },
    take: sessionIds.length,
  });
  const commitIds = commits.map((c) => c.id);
  const marks: MarkRow[] = commitIds.length
    ? bounded(
        await prisma.attendance_commit_marks.findMany({
          where: { ...scope, commit_id: { in: commitIds } },
          select: { session_id: true, learner_id: true, status: true },
          take: ATTENDANCE_DAILY_MAX_MARKS + 1,
        }),
      )
    : [];
  const corrections: CorrectionRow[] = commitIds.length
    ? bounded(
        await prisma.attendance_corrections.findMany({
          where: {
            ...scope,
            commit_id: { in: commitIds },
            corrected_at: { lte: query.asOf },
          },
          select: {
            commit_id: true,
            learner_id: true,
            status: true,
            policy_version_id: true,
          },
          orderBy: [{ version_no: 'asc' }],
          take: ATTENDANCE_DAILY_MAX_MARKS + 1,
        }),
      )
    : [];
  const timezone = await resolveTenantTimezone(prisma, query.tenantId);
  return sessions.map((s) =>
    toDailyRow(s, timezone, rostered, commits, marks, corrections),
  );
}

/** One session's labelled counts; learner ids never leave this function. */
export function toDailyRow(
  session: SessionRow,
  timezone: string,
  rostered: { session_id: string; learner_id: string }[],
  commits: CommitRow[],
  marks: MarkRow[],
  corrections: CorrectionRow[],
): ProjectionSourceRow {
  const commit = commits.find((c) => c.session_id === session.id) ?? null;
  const latest = new Map<string, CorrectionRow>();
  for (const c of corrections) {
    if (commit && c.commit_id === commit.id) latest.set(c.learner_id, c);
  }
  const current = new Map<string, string>();
  if (commit) {
    for (const m of marks) {
      if (m.session_id !== session.id) continue;
      current.set(m.learner_id, latest.get(m.learner_id)?.status ?? m.status);
    }
  }
  const learners = new Set<string>(current.keys());
  for (const r of rostered) {
    if (r.session_id === session.id) learners.add(r.learner_id);
  }
  const counts = { PRESENT: 0, ABSENT: 0, EXCUSED: 0, OTHER: 0, UNMARKED: 0 };
  for (const learner of learners) {
    const status = current.get(learner) ?? 'UNMARKED';
    if (status === 'UNMARKED') counts.UNMARKED += 1;
    else if ((STANDARD_STATUSES as readonly string[]).includes(status)) {
      counts[status as (typeof STANDARD_STATUSES)[number]] += 1;
    } else counts.OTHER += 1;
  }
  const policyVersionId =
    commit?.policy_version_id ?? session.policy_version_id;
  return {
    id: session.id,
    tenant_id: session.tenant_id,
    organization_id: session.organization_id,
    currency: null,
    amount: null,
    detail: {
      session_date: session.session_date.toISOString().slice(0, 10),
      timezone,
      cohort_id: session.cohort_id,
      configured_session: session.configured_session_id,
      register: commit ? 'COMMITTED' : 'NOT_COMMITTED',
      present: counts.PRESENT,
      absent: counts.ABSENT,
      excused: counts.EXCUSED,
      other_status: counts.OTHER,
      unmarked: counts.UNMARKED,
      counted_marks: learners.size - counts.UNMARKED,
      corrected_marks: latest.size,
      policy_version_id: policyVersionId,
      policy_changed: [...latest.values()].some(
        (c) => c.policy_version_id !== policyVersionId,
      ),
      unmarked_treatment: 'EXCLUDED_NOT_ABSENT',
      attended_rate: 'NOT_COMPUTED',
      attended_rate_reason:
        'LB-07 has not set which statuses count as attended',
      decision_use: 'NONE',
    },
  };
}

/** No resource authority (clinical/guardian/finance): rows carry counts only. */
export const attendanceDailyReportProjection: ReportProjectionDefinition = {
  name: ATTENDANCE_DAILY_PROJECTION,
  capability: `report.view.${ATTENDANCE_DAILY_PROJECTION}`,
  requiredAuthority: null,
  readSource: readAttendanceDailySource,
};
