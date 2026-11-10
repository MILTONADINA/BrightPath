/**
 * Feature 52 (BPB-API-COHORT-EXPORT) policy model: the export lifecycle states,
 * their transition table, the per-purpose catalogue operation ids, and the
 * retrieval decision and revocation. Only rules with a production caller are
 * kept here (export-lifecycle*.ts, export-generation.service.ts,
 * export-retrieval*.ts). Helpers with no production caller were deleted per the
 * CTO decision of 2026-11-10 and are not reintroduced until a caller exists.
 */

export const EXPORT_STATES = [
  'REQUESTED',
  'SNAPSHOT_BOUND',
  'GENERATING',
  'READY',
  'PARTIAL',
  'FAILED',
  'EXPIRED',
  'REVOKED_FOR_FUTURE_ACCESS',
  'PURGED',
] as const;
export type ExportState = (typeof EXPORT_STATES)[number];

const TRANSITIONS: Record<ExportState, readonly ExportState[]> = {
  REQUESTED: ['SNAPSHOT_BOUND', 'FAILED'],
  SNAPSHOT_BOUND: ['GENERATING', 'FAILED'],
  GENERATING: ['READY', 'PARTIAL', 'FAILED'],
  READY: ['EXPIRED', 'REVOKED_FOR_FUTURE_ACCESS'],
  PARTIAL: ['FAILED', 'EXPIRED', 'REVOKED_FOR_FUTURE_ACCESS'],
  FAILED: ['PURGED'],
  EXPIRED: ['PURGED'],
  REVOKED_FOR_FUTURE_ACCESS: ['PURGED'],
  PURGED: [],
};

/** FR-004/FR-005: only a COMPLETE generation from a bound snapshot may become READY. */
export function canTransition(from: ExportState, to: ExportState): boolean {
  return TRANSITIONS[from].includes(to);
}

/** FR-005: each purpose has its own catalogue operation id (working labels; LB-09 assigns the real ids). */
export const EXPORT_PURPOSES = [
  'DATA_SUBJECT_PORTABILITY',
  'ADMINISTRATIVE_REPORT',
  'REGULATOR_HANDOVER',
  'SUPPORT_EVIDENCE',
] as const;
export type ExportPurpose = (typeof EXPORT_PURPOSES)[number];

export function catalogueOperationIdFor(purpose: ExportPurpose): string {
  return `EXPORT.PURPOSE.${purpose}`;
}

/** FR-011/FR-012: the irreversibility notice key carried with every retrieval. */
export const IRREVERSIBILITY_NOTICE_KEY = 'export.irreversible_delivery';

export interface RetrievalGrantState {
  state: ExportState;
  requesterId: string;
  purpose: ExportPurpose;
  recipients: ReadonlyArray<{
    id: string;
    confirmedAt: Date | null;
    revokedAt: Date | null;
  }>;
  expiresAt: Date;
  artifactDigest: string;
}

export interface RetrievalRequest {
  requesterId: string;
  purpose: ExportPurpose;
  recipientId: string;
  artifactDigest: string;
  now: Date;
}

export type RetrievalDenial =
  | 'STATE'
  | 'REVOKED'
  | 'EXPIRED'
  | 'REQUESTER'
  | 'PURPOSE'
  | 'RECIPIENT'
  | 'ARTIFACT';

/** Every retrieval re-authorizes; the first failing check wins and releases no bytes. */
export function decideRetrieval(
  grant: RetrievalGrantState,
  request: RetrievalRequest,
): { allowed: true } | { allowed: false; reason: RetrievalDenial } {
  if (grant.state !== 'READY')
    return {
      allowed: false,
      reason: grant.state === 'REVOKED_FOR_FUTURE_ACCESS' ? 'REVOKED' : 'STATE',
    };
  if (request.now >= grant.expiresAt)
    return { allowed: false, reason: 'EXPIRED' };
  if (request.requesterId !== grant.requesterId)
    return { allowed: false, reason: 'REQUESTER' };
  if (request.purpose !== grant.purpose)
    return { allowed: false, reason: 'PURPOSE' };
  const recipient = grant.recipients.find((r) => r.id === request.recipientId);
  if (!recipient || !recipient.confirmedAt || recipient.revokedAt)
    return { allowed: false, reason: 'RECIPIENT' };
  if (request.artifactDigest !== grant.artifactDigest)
    return { allowed: false, reason: 'ARTIFACT' };
  return { allowed: true };
}

/** FR-013: revocation stops future access; it never claims recall of delivered bytes. */
export function revokeFutureAccess(): {
  state: 'REVOKED_FOR_FUTURE_ACCESS';
  recallClaimed: false;
} {
  return { state: 'REVOKED_FOR_FUTURE_ACCESS', recallClaimed: false };
}
