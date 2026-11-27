import { recordDigest } from '../record-boundary-common.helper';
import {
  ATTENDANCE_EXPORT_RATE_BASIS,
  ATTENDANCE_EXPORT_SUPPRESSION_FLOOR,
} from './attendance-export-policy.helper';
import { ExportInput } from './attendance-export-source.helper';

/**
 * Build the export artifact from one complete as-of input (FR-013, FR-014,
 * FR-016). Every figure states its numerator and denominator; an empty
 * denominator is labelled, never a rate. Below the suppression floor the
 * artifact carries no rows and no counts (LB-08 deny mode), the same rule the
 * counts and totals follow. Learners appear by id only (redaction: no names,
 * no clinical, conduct, finance or accommodation data).
 */

export interface ExportHeader {
  purpose: string;
  cohortId: string;
  periodFrom: string;
  periodTo: string;
  asOf: string;
}

export interface BuiltExport {
  artifact: Record<string, unknown>;
  artifactDigest: string;
  suppressed: boolean;
  numerator: number | null;
  denominator: number | null;
  learnerCount: number | null;
}

interface Tally {
  numerator: number;
  denominator: number;
  by_status: Record<string, number>;
}

function tally(statuses: string[]): Tally & { rate_state: string } {
  const by_status: Record<string, number> = {};
  for (const status of statuses)
    by_status[status] = (by_status[status] ?? 0) + 1;
  const numerator = by_status.PRESENT ?? 0;
  const denominator = statuses.length;
  return {
    numerator,
    denominator,
    by_status,
    rate_state: denominator > 0 ? 'COMPUTED' : 'NO_DENOMINATOR',
  };
}

export function buildExportArtifact(
  header: ExportHeader,
  input: ExportInput,
): BuiltExport {
  const learners = new Map<string, string[]>();
  for (const session of input.sessions) {
    for (const mark of session.marks) {
      const list = learners.get(mark.learner_id) ?? [];
      list.push(mark.status);
      learners.set(mark.learner_id, list);
    }
  }
  const base = {
    purpose: header.purpose,
    cohort_id: header.cohortId,
    period: { from: header.periodFrom, to: header.periodTo },
    as_of: header.asOf,
    policy_version_ids: input.policyVersionIds,
    source_digest: input.sourceDigest,
    completeness: 'COMPLETE',
    rate_basis: ATTENDANCE_EXPORT_RATE_BASIS,
    exclusion_basis: 'UNMARKED_NEVER_COMMITTED',
    session_count: input.sessions.length,
    suppression_floor: ATTENDANCE_EXPORT_SUPPRESSION_FLOOR,
  };

  if (learners.size < ATTENDANCE_EXPORT_SUPPRESSION_FLOOR) {
    const artifact = { ...base, suppressed: true };
    return {
      artifact,
      artifactDigest: recordDigest(artifact),
      suppressed: true,
      numerator: null,
      denominator: null,
      learnerCount: null,
    };
  }

  const allStatuses = input.sessions.flatMap((s) =>
    s.marks.map((m) => m.status),
  );
  const totals = tally(allStatuses);
  const artifact = {
    ...base,
    suppressed: false,
    totals: { ...totals, exclusions: 0, learner_count: learners.size },
    sessions: input.sessions.map((s) => ({
      session_id: s.session_id,
      session_date: s.session_date,
      configured_session_id: s.configured_session_id,
      commit_id: s.commit_id,
      effect_id: s.effect_id,
      correction_count: s.correction_count,
      ...tally(s.marks.map((m) => m.status)),
    })),
    learners: [...learners.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([learnerId, statuses]) => ({
        learner_id: learnerId,
        ...tally(statuses),
      })),
  };
  return {
    artifact,
    artifactDigest: recordDigest(artifact),
    suppressed: false,
    numerator: totals.numerator,
    denominator: totals.denominator,
    learnerCount: learners.size,
  };
}
