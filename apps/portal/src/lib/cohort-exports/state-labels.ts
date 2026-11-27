import type {
  CohortExportDocumentState,
  CohortExportJob,
  CohortExportPurpose,
  CohortExportState,
} from './types';

/**
 * BPB-API-COHORT-EXPORT screen vocabulary (Screen Requirements, US-52.2). The seven
 * labels come from the spec. PURGED has no spec label; its wording is an open question
 * and it is shown as unavailable with no action. Actions follow the backend lifecycle:
 * cancel before READY (cancelDecision), download only READY or PARTIAL
 * (decideRetrieval), revoke only READY or PARTIAL (revokeDecision).
 */

export const COHORT_EXPORT_STATE_LABELS: Readonly<Record<CohortExportState, string>> = {
  REQUESTED: 'Requested',
  SNAPSHOT_BOUND: 'Preparing',
  GENERATING: 'Preparing',
  VERIFIED: 'Preparing',
  READY: 'Ready',
  PARTIAL: 'Partly ready (limit reached)',
  FAILED: 'Failed',
  EXPIRED: 'Expired',
  REVOKED_FOR_FUTURE_ACCESS: 'Access removed',
  PURGED: 'No longer available',
};

export type CohortExportStateTone = 'info' | 'success' | 'warning' | 'error' | 'default';

export const COHORT_EXPORT_STATE_TONES: Readonly<
  Record<CohortExportState, CohortExportStateTone>
> = {
  REQUESTED: 'info',
  SNAPSHOT_BOUND: 'info',
  GENERATING: 'info',
  VERIFIED: 'info',
  READY: 'success',
  PARTIAL: 'warning',
  FAILED: 'error',
  EXPIRED: 'default',
  REVOKED_FOR_FUTURE_ACCESS: 'default',
  PURGED: 'default',
};

export const COHORT_EXPORT_PURPOSE_LABELS: Readonly<Record<CohortExportPurpose, string>> = {
  DATA_SUBJECT_PORTABILITY: 'Data subject copy (portability)',
  ADMINISTRATIVE_REPORT: 'Administrative report',
  REGULATOR_HANDOVER: 'Regulator handover',
  SUPPORT_EVIDENCE: 'Support evidence',
};

const CANCELLABLE: ReadonlySet<CohortExportState> = new Set([
  'REQUESTED',
  'SNAPSHOT_BOUND',
  'GENERATING',
  'VERIFIED',
]);
const RETRIEVABLE: ReadonlySet<CohortExportState> = new Set(['READY', 'PARTIAL']);
const PREPARING: ReadonlySet<CohortExportState> = new Set([
  'REQUESTED',
  'SNAPSHOT_BOUND',
  'GENERATING',
  'VERIFIED',
]);

export interface CohortExportAllowedActions {
  cancel: boolean;
  download: boolean;
  revoke: boolean;
}

/** Which actions the current state allows. Expiry by time also blocks download. */
export function allowedCohortExportActions(
  job: Pick<CohortExportJob, 'state' | 'expires_at'>,
  now: Date = new Date(),
): CohortExportAllowedActions {
  const expiredByTime =
    job.expires_at !== null && new Date(job.expires_at).getTime() <= now.getTime();
  return {
    cancel: CANCELLABLE.has(job.state),
    download: RETRIEVABLE.has(job.state) && !expiredByTime,
    revoke: RETRIEVABLE.has(job.state),
  };
}

export function isCohortExportPreparing(state: CohortExportState): boolean {
  return PREPARING.has(state);
}

export function cohortExportStateLabel(
  job: Pick<CohortExportJob, 'state'>,
): string {
  return COHORT_EXPORT_STATE_LABELS[job.state];
}

/** A cancelled job is FAILED with failure_reason CANCELLED (backend cancel rule). */
export function isCohortExportCancelled(
  job: Pick<CohortExportJob, 'state' | 'failure_reason'>,
): boolean {
  return job.state === 'FAILED' && job.failure_reason === 'CANCELLED';
}

/** Official-document stepper order (FR-009), each with a text label. */
export const COHORT_EXPORT_DOCUMENT_STEPS: ReadonlyArray<{
  key: CohortExportDocumentState;
  label: string;
}> = [
  { key: 'requested', label: 'Requested' },
  { key: 'source_frozen', label: 'Source frozen' },
  { key: 'generating', label: 'Generating' },
  { key: 'verified', label: 'Verified' },
  { key: 'issued', label: 'Issued' },
];

/** Human age: "2 min", "3 h", "1 day". Never a relative claim about freshness. */
export function formatCohortExportAge(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  const days = Math.floor(s / 86400);
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

/** "<date>, <time>" in the viewer's locale, or null when absent or unparseable. */
export function formatCohortAsOf(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
