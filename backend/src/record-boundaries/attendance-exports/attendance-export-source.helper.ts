import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  RecordBoundaryDb,
  recordDigest,
} from '../record-boundary-common.helper';
import {
  ATTENDANCE_EXPORT_MAX_MARKS,
  ATTENDANCE_EXPORT_MAX_PERIOD_DAYS,
  ATTENDANCE_EXPORT_MAX_SESSIONS,
} from './attendance-export-policy.helper';

/**
 * The complete, as-of input of one attendance export (FR-016). It is read
 * inside the export's Serializable transaction, so every row belongs to one
 * snapshot. A partial input (an uncommitted session, a commit whose marks do
 * not add up, a roster changed after commit, or mixed policy versions) refuses
 * instead of producing an artifact that could be read as a complete register.
 */

export interface ExportScope {
  tenantId: string;
  organizationId: string;
}

export interface ExportSessionInput {
  session_id: string;
  session_date: string;
  configured_session_id: string;
  commit_id: string;
  effect_id: string;
  correction_count: number;
  marks: { learner_id: string; status: string }[];
}

export interface ExportInput {
  sessions: ExportSessionInput[];
  policyVersionIds: string[];
  sourceDigest: string;
}

export interface ExportPeriod {
  from: Date;
  to: Date;
}

function incomplete(message: string): DomainException {
  return new DomainException(
    ErrorCode.ATTENDANCE_EXPORT_INPUT_INCOMPLETE,
    message,
  );
}

function localDate(value: string): Date | null {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10) === value ? date : null;
}

/** A real local-date period, from <= to, at most one academic year long. */
export function parseExportPeriod(from: string, to: string): ExportPeriod {
  const start = localDate(from);
  const end = localDate(to);
  const days =
    start && end ? (end.getTime() - start.getTime()) / 86_400_000 : -1;
  if (!start || !end || days < 0 || days >= ATTENDANCE_EXPORT_MAX_PERIOD_DAYS) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_EXPORT_PERIOD_INVALID,
      'The export period must be real dates, in order, and at most one year',
    );
  }
  return { from: start, to: end };
}

function sizeExceeded(): DomainException {
  return new DomainException(
    ErrorCode.ATTENDANCE_EXPORT_SIZE_EXCEEDED,
    'The export exceeds its size bound; narrow the period',
  );
}

export async function loadExportInput(
  tx: RecordBoundaryDb,
  scope: ExportScope,
  cohortId: string,
  period: ExportPeriod,
): Promise<ExportInput> {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const sessions = await tx.attendance_sessions.findMany({
    where: {
      ...where,
      cohort_id: cohortId,
      session_date: { gte: period.from, lte: period.to },
    },
    select: {
      id: true,
      session_date: true,
      configured_session_id: true,
      roster_version: true,
      status: true,
    },
    orderBy: [{ session_date: 'asc' }, { configured_session_id: 'asc' }],
    take: ATTENDANCE_EXPORT_MAX_SESSIONS + 1,
  });
  if (sessions.length > ATTENDANCE_EXPORT_MAX_SESSIONS) throw sizeExceeded();
  const sessionIds = sessions.map((s) => s.id);
  const commits = await tx.attendance_commits.findMany({
    where: { ...where, session_id: { in: sessionIds } },
    select: {
      id: true,
      session_id: true,
      effect_id: true,
      base_roster_version: true,
      policy_version_id: true,
      entry_count: true,
    },
    take: sessionIds.length,
  });
  const commitOf = new Map(commits.map((c) => [c.session_id, c]));
  for (const session of sessions) {
    const commit = commitOf.get(session.id);
    if (!commit)
      throw incomplete(
        'A session in the period is not committed; the export would be partial',
      );
    if (commit.base_roster_version !== session.roster_version) {
      throw incomplete(
        'A session roster changed after commit; the export would be stale',
      );
    }
  }
  const commitIds = commits.map((c) => c.id);
  const markCount = await tx.attendance_commit_marks.count({
    where: { ...where, commit_id: { in: commitIds } },
  });
  if (markCount > ATTENDANCE_EXPORT_MAX_MARKS) throw sizeExceeded();
  const marks = await tx.attendance_commit_marks.findMany({
    where: { ...where, commit_id: { in: commitIds } },
    select: { commit_id: true, learner_id: true, status: true },
    take: ATTENDANCE_EXPORT_MAX_MARKS,
  });
  const corrections = await tx.attendance_corrections.findMany({
    where: { ...where, commit_id: { in: commitIds } },
    select: {
      id: true,
      commit_id: true,
      learner_id: true,
      version_no: true,
      status: true,
      policy_version_id: true,
    },
    orderBy: [{ version_no: 'asc' }],
    take: ATTENDANCE_EXPORT_MAX_MARKS,
  });
  if (corrections.length >= ATTENDANCE_EXPORT_MAX_MARKS) throw sizeExceeded();

  // Latest appended version wins; the committed mark is version 1.
  const effective = new Map<string, string>();
  for (const m of marks)
    effective.set(`${m.commit_id}|${m.learner_id}`, m.status);
  const correctionCount = new Map<string, number>();
  for (const c of corrections) {
    effective.set(`${c.commit_id}|${c.learner_id}`, c.status);
    correctionCount.set(
      c.commit_id,
      (correctionCount.get(c.commit_id) ?? 0) + 1,
    );
  }
  const policies = new Set<string>([
    ...commits.map((c) => c.policy_version_id),
    ...corrections.map((c) => c.policy_version_id),
  ]);
  if (policies.size > 1) {
    throw incomplete(
      'The period spans more than one attendance policy version; export each version separately',
    );
  }

  const out: ExportSessionInput[] = sessions.map((session) => {
    const commit = commitOf.get(session.id)!;
    const sessionMarks = marks
      .filter((m) => m.commit_id === commit.id)
      .map((m) => ({
        learner_id: m.learner_id,
        status: effective.get(`${commit.id}|${m.learner_id}`)!,
      }))
      .sort((a, b) => a.learner_id.localeCompare(b.learner_id));
    if (sessionMarks.length !== commit.entry_count) {
      throw incomplete(
        'A committed register is missing marks; the export would be partial',
      );
    }
    return {
      session_id: session.id,
      session_date: session.session_date.toISOString().slice(0, 10),
      configured_session_id: session.configured_session_id,
      commit_id: commit.id,
      effect_id: commit.effect_id,
      correction_count: correctionCount.get(commit.id) ?? 0,
      marks: sessionMarks,
    };
  });
  const policyVersionIds = [...policies].sort();
  return {
    sessions: out,
    policyVersionIds,
    sourceDigest: recordDigest({
      sessions: sessions.map((s) => [s.id, s.roster_version]),
      commits: commits.map((c) => [c.id, c.effect_id]).sort(),
      corrections: corrections.map((c) => c.id).sort(),
      policy_version_ids: policyVersionIds,
    }),
  };
}
