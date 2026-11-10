/**
 * BPB-API-COHORT-EXPORT (feature 52) lifecycle rules: FR-004, FR-005, FR-006, FR-007.
 *
 * Pure: no I/O. An export is a durable operation with its own lifecycle, bound to one
 * purpose with its own catalogue operation id. Cancellation, timeout, a capped or
 * partial source, or a source change can never become READY. A generated export is
 * not an upload and never carries quarantine, scan or upload-truth state.
 */

/** FR-004 lifecycle. VERIFIED is the official-document refinement before READY. */
export const COHORT_EXPORT_STATES = [
  'REQUESTED',
  'SNAPSHOT_BOUND',
  'GENERATING',
  'VERIFIED',
  'READY',
  'PARTIAL',
  'FAILED',
  'EXPIRED',
  'REVOKED_FOR_FUTURE_ACCESS',
  'PURGED',
] as const;
export type CohortExportState = (typeof COHORT_EXPORT_STATES)[number];

/**
 * FR-005: separate purposes, each with its own catalogue operation id. Ids are working
 * labels until LB-09/LB-11 assign catalogue ids; none is admitted by any profile.
 */
export const COHORT_EXPORT_PURPOSES = {
  DATA_SUBJECT_PORTABILITY: 'export.data_subject_portability.request',
  ADMINISTRATIVE_REPORT: 'export.administrative_report.request',
  REGULATOR_HANDOVER: 'export.regulator_handover.request',
  SUPPORT_EVIDENCE: 'export.support_evidence.request',
} as const;
export type CohortExportPurpose = keyof typeof COHORT_EXPORT_PURPOSES;
export const COHORT_EXPORT_PURPOSE_KEYS = Object.keys(
  COHORT_EXPORT_PURPOSES,
) as CohortExportPurpose[];

export function catalogueOperationIdFor(purpose: CohortExportPurpose): string {
  return COHORT_EXPORT_PURPOSES[purpose];
}

export type CohortExportCompleteness = 'COMPLETE' | 'PARTIAL';

/** Terminal states: no further transition except purge. */
const TERMINAL: ReadonlySet<CohortExportState> = new Set([
  'FAILED',
  'EXPIRED',
  'REVOKED_FOR_FUTURE_ACCESS',
  'PURGED',
]);

const TRANSITIONS: Readonly<Record<CohortExportState, CohortExportState[]>> = {
  REQUESTED: ['SNAPSHOT_BOUND', 'FAILED'],
  SNAPSHOT_BOUND: ['GENERATING', 'FAILED'],
  GENERATING: ['VERIFIED', 'READY', 'PARTIAL', 'FAILED'],
  VERIFIED: ['READY', 'FAILED'],
  READY: ['EXPIRED', 'REVOKED_FOR_FUTURE_ACCESS'],
  PARTIAL: ['EXPIRED', 'REVOKED_FOR_FUTURE_ACCESS'],
  FAILED: ['PURGED'],
  EXPIRED: ['PURGED'],
  REVOKED_FOR_FUTURE_ACCESS: ['PURGED'],
  PURGED: [],
};

export function isTerminalState(state: CohortExportState): boolean {
  return TERMINAL.has(state);
}

export function canTransition(
  from: CohortExportState,
  to: CohortExportState,
): boolean {
  return TRANSITIONS[from].includes(to);
}

/** What the generator observed when it finished (or was stopped). */
export interface CohortGenerationOutcome {
  cancelled: boolean;
  timedOut: boolean;
  processFailed: boolean;
  sourceChanged: boolean;
  rowCap: number;
  cohortRowCount: number;
  renderedRowCount: number;
  artifactDigest: string | null;
  unsafeActiveContent: boolean;
  requiresVerification: boolean;
}

export type CohortGenerationVerdict =
  | { state: 'READY' | 'VERIFIED'; completeness: 'COMPLETE' }
  | {
      state: 'PARTIAL';
      completeness: 'PARTIAL';
      truncation: CohortTruncationEvidence;
    }
  | { state: 'FAILED'; reason: CohortExportFailureReason };

export type CohortExportFailureReason =
  | 'CANCELLED'
  | 'TIMEOUT'
  | 'PROCESS_FAILED'
  | 'SOURCE_CONFLICT'
  | 'UNSAFE_ACTIVE_CONTENT'
  | 'RENDER_INCOMPLETE';

export interface CohortTruncationEvidence {
  cohort_row_count: number;
  rendered_row_count: number;
  row_cap: number;
}

/**
 * FR-005/FR-006/FR-007: the only path to READY is a complete render of the whole frozen
 * cohort with a content digest and no observed source change. Anything else is FAILED or
 * an explicitly labelled PARTIAL with row-count and truncation evidence; never READY.
 */
export function decideGenerationOutcome(
  o: CohortGenerationOutcome,
): CohortGenerationVerdict {
  if (o.cancelled) return { state: 'FAILED', reason: 'CANCELLED' };
  if (o.timedOut) return { state: 'FAILED', reason: 'TIMEOUT' };
  if (o.processFailed) return { state: 'FAILED', reason: 'PROCESS_FAILED' };
  if (o.sourceChanged) return { state: 'FAILED', reason: 'SOURCE_CONFLICT' };
  if (o.unsafeActiveContent) {
    return { state: 'FAILED', reason: 'UNSAFE_ACTIVE_CONTENT' };
  }
  if (!o.artifactDigest)
    return { state: 'FAILED', reason: 'RENDER_INCOMPLETE' };
  const capped = o.cohortRowCount > o.rowCap;
  if (capped || o.renderedRowCount !== o.cohortRowCount) {
    if (!capped) return { state: 'FAILED', reason: 'RENDER_INCOMPLETE' };
    return {
      state: 'PARTIAL',
      completeness: 'PARTIAL',
      truncation: {
        cohort_row_count: o.cohortRowCount,
        rendered_row_count: o.renderedRowCount,
        row_cap: o.rowCap,
      },
    };
  }
  return {
    state: o.requiresVerification ? 'VERIFIED' : 'READY',
    completeness: 'COMPLETE',
  };
}

/** Mirror of the database CHECK: READY requires COMPLETE, matching counts and a digest. */
export function readyInvariantHolds(job: {
  state: CohortExportState;
  completeness: CohortExportCompleteness | null;
  cohort_row_count: number | null;
  artifact_row_count: number | null;
  artifact_digest: string | null;
}): boolean {
  if (job.state !== 'READY') return true;
  return (
    job.completeness === 'COMPLETE' &&
    job.artifact_digest !== null &&
    job.cohort_row_count !== null &&
    job.cohort_row_count === job.artifact_row_count
  );
}

/** FR-005: an export never carries upload semantics. */
export const UPLOAD_ONLY_FIELDS = [
  'quarantine_state',
  'scan_state',
  'scan_verdict',
  'upload_status',
] as const;

export function assertNoUploadSemantics(record: Record<string, unknown>): void {
  for (const field of UPLOAD_ONLY_FIELDS) {
    if (field in record) {
      throw new Error(`An export cannot carry upload field ${field}`);
    }
  }
}

/** Cancel is accepted only before READY; a replay on a cancelled job is the same answer. */
export function cancelDecision(
  state: CohortExportState,
  failureReason: string | null,
): 'CANCEL' | 'ALREADY_CANCELLED' | 'NOT_CANCELLABLE' {
  if (state === 'FAILED' && failureReason === 'CANCELLED') {
    return 'ALREADY_CANCELLED';
  }
  if (state === 'REQUESTED' || state === 'SNAPSHOT_BOUND') return 'CANCEL';
  if (state === 'GENERATING' || state === 'VERIFIED') return 'CANCEL';
  return 'NOT_CANCELLABLE';
}

/** Revoke stops future access only; a replay on a revoked job is the same answer. */
export function revokeDecision(
  state: CohortExportState,
): 'REVOKE' | 'ALREADY_REVOKED' | 'NOT_REVOCABLE' {
  if (state === 'REVOKED_FOR_FUTURE_ACCESS') return 'ALREADY_REVOKED';
  if (state === 'READY' || state === 'PARTIAL') return 'REVOKE';
  return 'NOT_REVOCABLE';
}
