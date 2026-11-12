import type { CohortExportState } from './api-cohort-export.helper';
import type { CohortExportPurpose } from './api-cohort-export.helper';

/**
 * BPB-API-COHORT-EXPORT US-52.3, FR-011, FR-012, FR-013, FR-014, FR-015, FR-016, FR-018.
 *
 * Pure retrieval policy. Every retrieval re-validates the current requester, purpose,
 * recipient, scope, retention state and exact artifact before any byte, and the
 * disclosure receipt is committed first (the service writes it in the same transaction
 * as the grant). Revocation stops FUTURE issuance and proxy reads only; delivered bytes
 * are never claimed recalled.
 */

/** FR-012/FR-013: the one irreversibility statement, by stable text key. */
export const EXPORT_IRREVERSIBILITY_NOTICE_KEY =
  'export.retrieval.irreversible_notice';
export const EXPORT_IRREVERSIBILITY_NOTICE =
  'Once downloaded, this file cannot be recalled. Revoking access stops future downloads only; copies already delivered, printed or shared are outside BrightPath control.';

/** Bounded capability lifetime (seconds). One purpose, never persisted client-side. */
export const RETRIEVAL_GRANT_TTL_SECONDS = 300;
/** LB-33 provisional proxy boundary: 1 MiB per chunk (feature 26 value). */
export const PROXY_CHUNK_BYTES = 1_048_576;

export type RetrievalDenial =
  | 'NOT_FOUND'
  | 'WRONG_PURPOSE'
  | 'RECIPIENT_MISMATCH'
  | 'RECIPIENT_REVOKED'
  | 'SCOPE_LOST'
  | 'NOT_RETRIEVABLE'
  | 'EXPIRED'
  | 'REVOKED'
  | 'ARTIFACT_MISMATCH'
  | 'ISSUER_AUTHORITY_MISSING';

export interface RetrievalJobView {
  state: CohortExportState;
  purpose: CohortExportPurpose;
  organization_id: string;
  artifact_digest: string | null;
  expires_at: Date | null;
  /** FR-018: issued official documents must carry server issuer authority. */
  official_document: boolean;
  issuer_key_id: string | null;
  /** Upload origin is never issuer authority (FR-018). */
  origin: 'GENERATED' | 'UPLOAD';
}

export interface RetrievalRecipientView {
  recipient_id: string;
  confirmed_at: Date | null;
  revoked_at: Date | null;
}

export interface RetrievalRequest {
  caller_id: string;
  purpose: CohortExportPurpose;
  /** The digest the caller expects (optional pin; substitution check). */
  expected_digest?: string;
  caller_scope_covers_leaf: boolean;
  now: Date;
}

export type RetrievalDecision =
  | { ok: true; artifact_digest: string; grant_expires_at: Date }
  | { ok: false; denial: RetrievalDenial };

/**
 * FR-011/FR-014/FR-015/FR-018: one decision over current state. Wrong caller and
 * substituted recipient both answer RECIPIENT_MISMATCH; the controller maps every denial
 * to the same not-found body as an absent export so existence does not leak.
 */
export function decideRetrieval(
  job: RetrievalJobView | null,
  recipients: ReadonlyArray<RetrievalRecipientView>,
  req: RetrievalRequest,
): RetrievalDecision {
  if (!job) return deny('NOT_FOUND');
  if (!req.caller_scope_covers_leaf) return deny('SCOPE_LOST');
  if (job.purpose !== req.purpose) return deny('WRONG_PURPOSE');
  const recipient = recipients.find((r) => r.recipient_id === req.caller_id);
  if (!recipient || !recipient.confirmed_at) return deny('RECIPIENT_MISMATCH');
  if (recipient.revoked_at && recipient.revoked_at <= req.now) {
    return deny('RECIPIENT_REVOKED');
  }
  if (job.state === 'REVOKED_FOR_FUTURE_ACCESS') return deny('REVOKED');
  if (job.state === 'EXPIRED' || job.state === 'PURGED') return deny('EXPIRED');
  if (job.expires_at && job.expires_at <= req.now) return deny('EXPIRED');
  if (job.state !== 'READY' && job.state !== 'PARTIAL') {
    return deny('NOT_RETRIEVABLE');
  }
  if (!job.artifact_digest) return deny('ARTIFACT_MISMATCH');
  if (req.expected_digest && req.expected_digest !== job.artifact_digest) {
    return deny('ARTIFACT_MISMATCH');
  }
  if (
    job.official_document &&
    (job.origin !== 'GENERATED' || !job.issuer_key_id)
  ) {
    return deny('ISSUER_AUTHORITY_MISSING');
  }
  const ttlEnd = new Date(
    req.now.getTime() + RETRIEVAL_GRANT_TTL_SECONDS * 1000,
  );
  const grantEnd =
    job.expires_at && job.expires_at < ttlEnd ? job.expires_at : ttlEnd;
  return {
    ok: true,
    artifact_digest: job.artifact_digest,
    grant_expires_at: grantEnd,
  };
}

function deny(denial: RetrievalDenial): RetrievalDecision {
  return { ok: false, denial };
}

export interface GrantView {
  export_id: string;
  requester_id: string;
  purpose: CohortExportPurpose;
  artifact_digest: string;
  expires_at: Date;
  revoked_at: Date | null;
}

/**
 * FR-014 proxy boundary: before EVERY chunk the proxy re-runs the full retrieval
 * decision plus the grant binding. A changed relationship, expiry or revocation stops
 * the stream at the next declared chunk boundary; a restart has no in-memory bearer and
 * must reacquire a grant under current authority.
 */
export function proxyMayServeNextChunk(
  grant: GrantView | null,
  decision: RetrievalDecision,
  callerId: string,
  now: Date,
): boolean {
  if (!grant || !decision.ok) return false;
  if (grant.requester_id !== callerId) return false;
  if (grant.revoked_at) return false;
  if (grant.expires_at <= now) return false;
  return grant.artifact_digest === decision.artifact_digest;
}

/** FR-014: a replay of the same retrieval intent within the grant lifetime reuses it. */
export function grantReuseDecision(
  existing: GrantView | null,
  requestDigest: string,
  storedDigest: string | null,
  now: Date,
): 'NEW' | 'REUSE' | 'KEY_REUSED' {
  if (!existing) return 'NEW';
  if (storedDigest !== null && storedDigest !== requestDigest)
    return 'KEY_REUSED';
  if (existing.revoked_at || existing.expires_at <= now) return 'NEW';
  return 'REUSE';
}

/**
 * FR-016: the minimum notice a digital delivery may carry. It names no learner, no file
 * content and no storage path; only the export reference, the purpose and the accepted
 * expiry statement.
 */
export interface MinimumDeliveryNotice {
  export_id: string;
  purpose: CohortExportPurpose;
  capability_expires_at: string;
  expiry_statement: string;
  irreversibility_notice_key: string;
}

export function buildMinimumDeliveryNotice(
  exportId: string,
  purpose: CohortExportPurpose,
  capabilityExpiresAt: Date,
): MinimumDeliveryNotice {
  return {
    export_id: exportId,
    purpose,
    capability_expires_at: capabilityExpiresAt.toISOString(),
    expiry_statement:
      'This link works only for its stated purpose until the time shown. Revoking it stops future use; it does not recall a copy already downloaded.',
    irreversibility_notice_key: EXPORT_IRREVERSIBILITY_NOTICE_KEY,
  };
}

/** FR-016: a physical issue keeps who received it and the custody receipt. */
export interface PhysicalIssueCustody {
  recipient_id: string;
  handed_over_by: string;
  handed_over_at: string;
  custody_receipt_ref: string;
}

export function validatePhysicalIssueCustody(
  c: Partial<PhysicalIssueCustody>,
): c is PhysicalIssueCustody {
  return Boolean(
    c.recipient_id &&
    c.handed_over_by &&
    c.handed_over_at &&
    c.custody_receipt_ref &&
    !Number.isNaN(Date.parse(c.handed_over_at)),
  );
}

/**
 * FR-015: an unpaid fee is never itself a retrieval denial. Only the authority facts
 * above may deny; this guard lets a caller assert no finance predicate leaked in.
 */
export const RETRIEVAL_DENIAL_INPUTS = [
  'caller_scope_covers_leaf',
  'purpose',
  'recipient',
  'state',
  'expires_at',
  'artifact_digest',
  'issuer_key_id',
] as const;
