/**
 * Feature 52 (BPB-API-COHORT-EXPORT) D2 policy: a pure, non-activating model of
 * the export lifecycle, the page-vs-cohort label rule, cell neutralisation,
 * retrieval decisions and document issuance. Release 1 has no exports
 * (OWNER-EXPORT-001 Option A), so nothing here is wired to a route. The D3/D4
 * primitives call these rules; the tests in graph-api-cohort-export-policy-helper.spec.ts
 * pin each rule to its spec row.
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

export const DOCUMENT_STATES = [
  'requested',
  'source_frozen',
  'generating',
  'verified',
  'issued',
] as const;
export type DocumentState = (typeof DOCUMENT_STATES)[number];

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

/**
 * Cancel and timeout end in FAILED with a reason; they never become READY and
 * never keep partial bytes (FR-005/FR-006).
 */
export type TerminalReason =
  | 'CANCELLED'
  | 'TIMED_OUT'
  | 'SOURCE_CONFLICT'
  | 'CAP_REACHED'
  | 'RENDER_FAILED';

export function finishGeneration(input: {
  complete: boolean;
  rowCount: number;
  rowCap: number;
  cancelled: boolean;
  timedOut: boolean;
  sourceChanged: boolean;
}): {
  state: 'READY' | 'PARTIAL' | 'FAILED';
  reason?: TerminalReason;
  purgePartialBytes: boolean;
} {
  if (input.cancelled)
    return { state: 'FAILED', reason: 'CANCELLED', purgePartialBytes: true };
  if (input.timedOut)
    return { state: 'FAILED', reason: 'TIMED_OUT', purgePartialBytes: true };
  if (input.sourceChanged)
    return {
      state: 'FAILED',
      reason: 'SOURCE_CONFLICT',
      purgePartialBytes: true,
    };
  if (input.rowCount > input.rowCap)
    return {
      state: 'PARTIAL',
      reason: 'CAP_REACHED',
      purgePartialBytes: false,
    };
  if (!input.complete)
    return {
      state: 'PARTIAL',
      reason: 'RENDER_FAILED',
      purgePartialBytes: false,
    };
  return { state: 'READY', purgePartialBytes: false };
}

/** FR-002: a page sum is a PAGE total; only a snapshot cohort total claims completeness. */
export type TotalLabel =
  | { kind: 'PAGE_TOTAL'; value: number; label: 'Page total' }
  | {
      kind: 'COHORT_TOTAL';
      value: number;
      completeness: 'SNAPSHOT';
      asOf: string;
      scopeDigest: string;
    };

export function pageTotal(value: number): TotalLabel {
  return { kind: 'PAGE_TOTAL', value, label: 'Page total' };
}

export function cohortTotal(input: {
  value: number;
  asOf: string;
  scopeDigest: string;
}): TotalLabel {
  if (!input.asOf || !input.scopeDigest) {
    throw new Error('A cohort total needs as_of and scope_digest');
  }
  return {
    kind: 'COHORT_TOTAL',
    completeness: 'SNAPSHOT',
    value: input.value,
    asOf: input.asOf,
    scopeDigest: input.scopeDigest,
  };
}

/** US-52.1 mixed-authority rule: only rows the caller may see are counted. */
export function countVisible<T>(
  rows: readonly T[],
  canSee: (row: T) => boolean,
): number {
  return rows.filter(canSee).length;
}

/** FR-006: neutralise a cell whose first character would be read as a formula or control. */
export function neutraliseCell(value: string): string {
  return /^[=+\-@\t\r\n]/.test(value) ? `'${value}` : value;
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

/** FR-011/FR-012: the disclosure receipt is committed before the byte capability. */
export const IRREVERSIBILITY_NOTICE_KEY = 'export.irreversible_delivery';
export const IRREVERSIBILITY_NOTICE_TEXT =
  'Once downloaded, this file cannot be recalled. Access can be removed so nobody new can download it.';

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

/**
 * Issues a one-purpose capability only after the receipt write succeeds. If the
 * receipt cannot be retained, no grant exists (FR-011, SC-004).
 */
export async function issueRetrievalGrant(
  writeReceipt: () => Promise<void>,
  expiresAt: Date,
): Promise<{
  kind: 'CAPABILITY';
  expiresAt: Date;
  notice: typeof IRREVERSIBILITY_NOTICE_KEY;
}> {
  await writeReceipt();
  return { kind: 'CAPABILITY', expiresAt, notice: IRREVERSIBILITY_NOTICE_KEY };
}

/** FR-013: revocation stops future access; it never claims recall of delivered bytes. */
export function revokeFutureAccess(): {
  state: 'REVOKED_FOR_FUTURE_ACCESS';
  recallClaimed: false;
} {
  return { state: 'REVOKED_FOR_FUTURE_ACCESS', recallClaimed: false };
}

/** FR-004/FR-006: a snapshot changed after bind is a typed conflict, never a silent re-read. */
export function checkSourceChange(
  snapshotDigest: string,
  liveDigest: string,
): 'UNCHANGED' | 'CONFLICT' {
  return snapshotDigest === liveDigest ? 'UNCHANGED' : 'CONFLICT';
}

/** FR-008: a server issue binds source digest, template, locale and hash. */
export function bindIssue(input: {
  sourceDigest?: string;
  template?: string;
  locale?: string;
  hash?: string;
  renderedByServer: boolean;
  renderComplete: boolean;
}): { sourceDigest: string; template: string; locale: string; hash: string } {
  if (!input.renderedByServer || !input.renderComplete) {
    throw new Error('Only a complete server render can be issued');
  }
  if (!input.sourceDigest || !input.template || !input.locale || !input.hash) {
    throw new Error('Issue must bind source digest, template, locale and hash');
  }
  return {
    sourceDigest: input.sourceDigest,
    template: input.template,
    locale: input.locale,
    hash: input.hash,
  };
}

/** FR-009: official documents issue only from VERIFIED; an upload never confers issuer authority. */
export function canIssueDocument(input: {
  state: DocumentState;
  complete: boolean;
}): boolean {
  return input.state === 'verified' && input.complete;
}

export function uploadConfersIssuerAuthority(): false {
  return false;
}

/** FR-018: the evidence that backs an issued document. Only a complete server generation is issuer evidence. */
export const ISSUE_EVIDENCE = ['GENERATION', 'USABLE_UPLOAD'] as const;
export type IssueEvidence = (typeof ISSUE_EVIDENCE)[number];

/**
 * FR-018: a USABLE upload, a scan success or any object-store write never
 * establishes an issued document. Only a verified server generation may.
 */
export function canIssueDocumentFrom(input: {
  state: DocumentState;
  complete: boolean;
  evidence: IssueEvidence;
}): boolean {
  if (input.evidence !== 'GENERATION') return false;
  return canIssueDocument({ state: input.state, complete: input.complete });
}

/** FR-009 / BP-BLUEPRINT-0482-R01: a generation stuck past its threshold raises an age signal. */
export function generationAgeSignal(
  startedAt: Date,
  now: Date,
  thresholdSeconds: number,
): boolean {
  return (now.getTime() - startedAt.getTime()) / 1000 > thresholdSeconds;
}

/** FR-007/FR-008: a correction keeps the prior artifact and links supersession. */
export function supersede(
  previousId: string,
  correctedId: string,
): { previousRetained: true; supersedesId: string; correctedId: string } {
  return { previousRetained: true, supersedesId: previousId, correctedId };
}

/** FR-010: an export never marks anything paid; partial acknowledgement keeps per-payee indeterminate outcomes. */
export function bankExportOutcome(
  payeeIds: readonly string[],
  acknowledged: ReadonlySet<string>,
): {
  paid: never[];
  payees: Array<{ payeeId: string; outcome: 'ACKNOWLEDGED' | 'INDETERMINATE' }>;
} {
  return {
    paid: [],
    payees: payeeIds.map((payeeId) => ({
      payeeId,
      outcome: acknowledged.has(payeeId) ? 'ACKNOWLEDGED' : 'INDETERMINATE',
    })),
  };
}

export function payrollExportInput(input: { approvedSnapshot: boolean }): {
  allowed: boolean;
  reason?: 'SNAPSHOT_NOT_APPROVED';
} {
  return input.approvedSnapshot
    ? { allowed: true }
    : { allowed: false, reason: 'SNAPSHOT_NOT_APPROVED' };
}

/** FR-010: a partial or stale attendance page is never labelled a complete register. */
export function attendanceRegisterLabel(input: {
  complete: boolean;
  denominator: number;
  sourceVersion: string;
}): {
  label: 'COMPLETE_REGISTER' | 'PARTIAL_PAGE';
  denominator: number;
  sourceVersion: string;
} {
  return {
    label: input.complete ? 'COMPLETE_REGISTER' : 'PARTIAL_PAGE',
    denominator: input.denominator,
    sourceVersion: input.sourceVersion,
  };
}

/** FR-015 sibling-school rule: payer history is readable only in the school it belongs to. */
export function payerHistoryVisible(
  actorSchoolId: string,
  recordSchoolId: string,
): boolean {
  return actorSchoolId === recordSchoolId;
}

/** FR-015: a missing fee never denies a separately protected access right. */
export function transcriptAccess(input: {
  hasAccessRight: boolean;
  feeOutstanding: boolean;
}): {
  allowed: boolean;
  feeLabel: boolean;
} {
  return { allowed: input.hasAccessRight, feeLabel: input.feeOutstanding };
}

/** FR-017: a retained offline report locks at expiry or revocation and never renews authority. */
export function retainedReportView(input: {
  asOf: Date;
  expiresAt: Date;
  revoked: boolean;
  now: Date;
}): {
  locked: boolean;
  showAsOf: Date;
  renewsAuthority: false;
} {
  return {
    locked: input.revoked || input.now >= input.expiresAt,
    showAsOf: input.asOf,
    renewsAuthority: false,
  };
}

/** FR-018: a usable upload and a generated document are separate authorities. */
export function documentTruthFromUpload(): 'NOT_ESTABLISHED_BY_UPLOAD' {
  return 'NOT_ESTABLISHED_BY_UPLOAD';
}

/** FR-002: an intent key replays the same job only for the same filters. */
export function intentConflict(
  existingFilterDigest: string,
  incomingFilterDigest: string,
): 'SAME_INTENT' | 'CONFLICT' {
  return existingFilterDigest === incomingFilterDigest
    ? 'SAME_INTENT'
    : 'CONFLICT';
}
