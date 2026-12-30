import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { RecordBoundaryDb } from '../record-boundary-common.helper';

/**
 * The committed attendance a course projection is computed from (FR-015). It
 * reads the record-boundary attendance tables (sessions, session marks, commits,
 * commit marks, corrections), never the legacy registers, and is called inside
 * the projection's RepeatableRead snapshot. Every query carries the tenant AND
 * the school predicate; Prisma bypasses RLS.
 */

export interface ProjectionScope {
  tenantId: string;
  organizationId: string;
}

export interface ProjectionPeriod {
  from: Date;
  to: Date;
}

/** One learner in one session. `status` null: rostered but not committed. */
export interface ProjectionMarkRow {
  cohortId: string;
  learnerId: string;
  status: string | null;
  /** Commit effect id plus the latest correction id, when committed. */
  versionIds: string[];
  policyVersionId: string | null;
}

export const PROJECTION_MAX_SESSIONS = 2_000;
export const PROJECTION_MAX_MARKS = 20_000;
const PROJECTION_MAX_PERIOD_DAYS = 366;

function sizeExceeded(): DomainException {
  return new DomainException(
    ErrorCode.ATTENDANCE_PROJECTION_SIZE_EXCEEDED,
    'The projection exceeds its size bound; narrow the period or page size',
  );
}

function localDate(value: string): Date | null {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10) === value ? date : null;
}

/** A real local-date period, from <= to, at most one year long. */
export function parseProjectionPeriod(
  from: string,
  to: string,
): ProjectionPeriod {
  const start = localDate(from);
  const end = localDate(to);
  const days =
    start && end ? (end.getTime() - start.getTime()) / 86_400_000 : -1;
  if (!start || !end || days < 0 || days >= PROJECTION_MAX_PERIOD_DAYS) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_PROJECTION_PERIOD_INVALID,
      'The projection period must be real dates, in order, and at most one year',
    );
  }
  return { from: start, to: end };
}

export async function loadProjectionMarks(
  tx: RecordBoundaryDb,
  scope: ProjectionScope,
  cohortIds: string[],
  learnerIds: string[],
  period: ProjectionPeriod,
): Promise<ProjectionMarkRow[]> {
  if (cohortIds.length === 0 || learnerIds.length === 0) return [];
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const sessions = await tx.attendance_sessions.findMany({
    where: {
      ...where,
      cohort_id: { in: cohortIds },
      session_date: { gte: period.from, lte: period.to },
    },
    select: { id: true, cohort_id: true },
    take: PROJECTION_MAX_SESSIONS + 1,
  });
  if (sessions.length > PROJECTION_MAX_SESSIONS) throw sizeExceeded();
  const sessionIds = sessions.map((s) => s.id);
  if (sessionIds.length === 0) return [];
  const learnerFilter = { learner_id: { in: learnerIds } };
  const rostered = await tx.attendance_session_marks.findMany({
    where: { ...where, ...learnerFilter, session_id: { in: sessionIds } },
    select: { session_id: true, learner_id: true },
    take: PROJECTION_MAX_MARKS + 1,
  });
  if (rostered.length > PROJECTION_MAX_MARKS) throw sizeExceeded();
  const commits = await tx.attendance_commits.findMany({
    where: { ...where, session_id: { in: sessionIds } },
    select: {
      id: true,
      session_id: true,
      effect_id: true,
      policy_version_id: true,
    },
    take: sessionIds.length,
  });
  const commitIds = commits.map((c) => c.id);
  const committed = commitIds.length
    ? await tx.attendance_commit_marks.findMany({
        where: { ...where, ...learnerFilter, commit_id: { in: commitIds } },
        select: {
          commit_id: true,
          session_id: true,
          learner_id: true,
          status: true,
        },
        take: PROJECTION_MAX_MARKS + 1,
      })
    : [];
  if (committed.length > PROJECTION_MAX_MARKS) throw sizeExceeded();
  const corrections = commitIds.length
    ? await tx.attendance_corrections.findMany({
        where: { ...where, ...learnerFilter, commit_id: { in: commitIds } },
        select: {
          id: true,
          commit_id: true,
          learner_id: true,
          status: true,
          policy_version_id: true,
        },
        orderBy: [{ version_no: 'asc' }],
        take: PROJECTION_MAX_MARKS + 1,
      })
    : [];
  if (corrections.length > PROJECTION_MAX_MARKS) throw sizeExceeded();
  return assembleRows(sessions, rostered, commits, committed, corrections);
}

type SessionRow = { id: string; cohort_id: string };
type CommitRow = {
  id: string;
  session_id: string;
  effect_id: string;
  policy_version_id: string;
};
type CommitMarkRow = {
  commit_id: string;
  session_id: string;
  learner_id: string;
  status: string;
};
type CorrectionRow = {
  id: string;
  commit_id: string;
  learner_id: string;
  status: string;
  policy_version_id: string;
};

/** Latest appended version wins; the committed mark is version 1 (FR-010). */
function assembleRows(
  sessions: SessionRow[],
  rostered: { session_id: string; learner_id: string }[],
  commits: CommitRow[],
  committed: CommitMarkRow[],
  corrections: CorrectionRow[],
): ProjectionMarkRow[] {
  const cohortOf = new Map(sessions.map((s) => [s.id, s.cohort_id]));
  const commitOf = new Map(commits.map((c) => [c.session_id, c]));
  const commitMark = new Map(
    committed.map((m) => [`${m.session_id}|${m.learner_id}`, m]),
  );
  const latest = new Map<string, CorrectionRow>();
  for (const c of corrections) latest.set(`${c.commit_id}|${c.learner_id}`, c);
  const keys = new Set<string>([
    ...rostered.map((r) => `${r.session_id}|${r.learner_id}`),
    ...committed.map((m) => `${m.session_id}|${m.learner_id}`),
  ]);
  const rows: ProjectionMarkRow[] = [];
  for (const key of [...keys].sort()) {
    const [sessionId, learnerId] = key.split('|');
    const cohortId = cohortOf.get(sessionId);
    if (!cohortId) continue;
    const commit = commitOf.get(sessionId);
    const mark = commitMark.get(key);
    if (!commit || !mark) {
      rows.push({
        cohortId,
        learnerId,
        status: null,
        versionIds: [],
        policyVersionId: null,
      });
      continue;
    }
    const correction = latest.get(`${commit.id}|${learnerId}`);
    rows.push({
      cohortId,
      learnerId,
      status: correction?.status ?? mark.status,
      versionIds: correction
        ? [commit.effect_id, correction.id]
        : [commit.effect_id],
      policyVersionId:
        correction?.policy_version_id ?? commit.policy_version_id,
    });
  }
  return rows;
}
