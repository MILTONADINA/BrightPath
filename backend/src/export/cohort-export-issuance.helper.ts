import { sha256Hex } from './cohort-export-snapshot.helper';

/**
 * BPB-API-COHORT-EXPORT FR-008, FR-009, FR-010, FR-018: official-document issuance and
 * approved-snapshot rules. Pure: no I/O, no key material. Signing keys and renderers are
 * provider adapters with no live implementation; these rules decide only what may be
 * issued and what verification may truthfully say.
 */

/** FR-009 document states, distinct from each other. */
export const OFFICIAL_DOCUMENT_STATES = [
  'requested',
  'source_frozen',
  'generating',
  'verified',
  'issued',
] as const;
export type OfficialDocumentState = (typeof OFFICIAL_DOCUMENT_STATES)[number];

/** Map the shared export lifecycle onto the document stepper (one lifecycle, R-5). */
export function officialDocumentStateFor(
  exportState: string,
): OfficialDocumentState | null {
  switch (exportState) {
    case 'REQUESTED':
      return 'requested';
    case 'SNAPSHOT_BOUND':
      return 'source_frozen';
    case 'GENERATING':
      return 'generating';
    case 'VERIFIED':
      return 'verified';
    case 'READY':
      return 'issued';
    default:
      return null;
  }
}

/** FR-009 age signal: seconds in the current state; above the threshold it is stuck. */
export function issuanceAgeSignal(
  stateChangedAt: Date,
  now: Date,
  thresholdSeconds: number,
): { age_seconds: number; stuck: boolean } {
  const age = Math.max(
    0,
    Math.floor((now.getTime() - stateChangedAt.getTime()) / 1000),
  );
  return { age_seconds: age, stuck: age > thresholdSeconds };
}

export type IssueRefusal =
  | 'CLIENT_RENDERED'
  | 'RENDER_INCOMPLETE'
  | 'SOURCE_PARTIAL'
  | 'RESULT_UNPUBLISHED'
  | 'NOT_VERIFIED'
  | 'UPLOAD_HAS_NO_ISSUER_AUTHORITY'
  | 'ISSUER_KEY_MISSING';

export interface IssueCandidate {
  origin: 'SERVER_RENDERER' | 'CLIENT' | 'UPLOAD';
  render_complete: boolean;
  source_complete: boolean;
  /** Every source result is published/released (no missing or unpublished result). */
  all_results_published: boolean;
  state: string;
  issuer_key_id: string | null;
  /** Upload or scan status is ignored on purpose: it never confers truth (FR-018). */
  upload_status?: string;
  scan_status?: string;
}

/**
 * FR-008/FR-009/FR-018: only a complete server render over a complete, fully published
 * frozen source, verified and bound to an issuer key, may be issued. A client render or
 * an upload never may, whatever its upload or scan status says.
 */
export function decideIssue(c: IssueCandidate): IssueRefusal | null {
  if (c.origin === 'UPLOAD') return 'UPLOAD_HAS_NO_ISSUER_AUTHORITY';
  if (c.origin === 'CLIENT') return 'CLIENT_RENDERED';
  if (!c.render_complete) return 'RENDER_INCOMPLETE';
  if (!c.source_complete) return 'SOURCE_PARTIAL';
  if (!c.all_results_published) return 'RESULT_UNPUBLISHED';
  if (c.state !== 'VERIFIED') return 'NOT_VERIFIED';
  if (!c.issuer_key_id) return 'ISSUER_KEY_MISSING';
  return null;
}

/** FR-009 signature binding: the issuer key identity binds the exact issued bytes. */
export interface IssuedDocumentSeal {
  artifact_digest: string;
  issuer_key_id: string;
  issued_at: string;
  seal_digest: string;
}

export function sealIssuedDocument(
  artifactDigest: string,
  issuerKeyId: string,
  issuedAt: Date,
): IssuedDocumentSeal {
  const issued = issuedAt.toISOString();
  return {
    artifact_digest: artifactDigest,
    issuer_key_id: issuerKeyId,
    issued_at: issued,
    seal_digest: sha256Hex(`${artifactDigest}|${issuerKeyId}|${issued}`),
  };
}

export interface IssuerKeyHistory {
  key_id: string;
  valid_from: Date;
  rotated_at: Date | null;
  revoked_at: Date | null;
}

export type HistoricalVerification =
  | 'VALID'
  | 'VALID_KEY_SINCE_ROTATED'
  | 'KEY_REVOKED_AFTER_ISSUE'
  | 'KEY_REVOKED_BEFORE_ISSUE'
  | 'BYTES_MISMATCH'
  | 'UNKNOWN_KEY'
  | 'SUPERSEDED';

/**
 * FR-009 truthful historical verification: rotation after issue keeps the document
 * valid and says so; revocation is reported against the issue time, never hidden; a
 * superseded document still verifies as what it was and names its successor.
 */
export function verifyIssuedDocument(
  seal: IssuedDocumentSeal,
  presentedDigest: string,
  keys: ReadonlyArray<IssuerKeyHistory>,
  supersededBy: string | null,
): HistoricalVerification {
  if (presentedDigest !== seal.artifact_digest) return 'BYTES_MISMATCH';
  const expected = sha256Hex(
    `${seal.artifact_digest}|${seal.issuer_key_id}|${seal.issued_at}`,
  );
  if (expected !== seal.seal_digest) return 'BYTES_MISMATCH';
  const key = keys.find((k) => k.key_id === seal.issuer_key_id);
  if (!key) return 'UNKNOWN_KEY';
  const issuedAt = new Date(seal.issued_at);
  if (key.revoked_at && key.revoked_at <= issuedAt)
    return 'KEY_REVOKED_BEFORE_ISSUE';
  if (key.revoked_at) return 'KEY_REVOKED_AFTER_ISSUE';
  if (supersededBy) return 'SUPERSEDED';
  if (key.rotated_at && key.rotated_at > issuedAt)
    return 'VALID_KEY_SINCE_ROTATED';
  return 'VALID';
}

/** FR-008 correction: the prior artifact is retained and linked, never rewritten. */
export function supersessionLink(
  priorExportId: string,
  priorDigest: string,
  correctedDigest: string,
): { supersedes_id: string; prior_digest: string; corrected_digest: string } {
  if (priorDigest === correctedDigest) {
    throw new Error('a correction must change the issued bytes');
  }
  return {
    supersedes_id: priorExportId,
    prior_digest: priorDigest,
    corrected_digest: correctedDigest,
  };
}

/** FR-010: a payroll/bank file only from an APPROVED snapshot. */
export function payrollExportAllowed(snapshotStatus: string | null): boolean {
  return snapshotStatus === 'APPROVED';
}

export type PayeeOutcome = 'ACKNOWLEDGED' | 'REJECTED' | 'INDETERMINATE';

/**
 * FR-010: export success marks nothing paid; a partial bank acknowledgement keeps every
 * unacknowledged payee INDETERMINATE rather than inferring success or failure.
 */
export function reconcileBankAcknowledgement(
  payeeIds: readonly string[],
  acknowledged: ReadonlyMap<string, 'ACKNOWLEDGED' | 'REJECTED'>,
): Array<{ payee_id: string; outcome: PayeeOutcome; marked_paid: false }> {
  return payeeIds.map((id) => ({
    payee_id: id,
    outcome: acknowledged.get(id) ?? 'INDETERMINATE',
    marked_paid: false,
  }));
}

/** FR-010 attendance register: complete only for one as-of cohort with exact denominators. */
export interface AttendanceRegisterInput {
  page_is_partial: boolean;
  page_is_stale: boolean;
  cohort_as_of: Date | null;
  denominator: number;
  recorded_rows: number;
  source_versions_bound: boolean;
}

export function attendanceRegisterLabel(
  i: AttendanceRegisterInput,
): 'COMPLETE_REGISTER' | 'PARTIAL_NOT_A_REGISTER' {
  const complete =
    !i.page_is_partial &&
    !i.page_is_stale &&
    i.cohort_as_of !== null &&
    i.source_versions_bound &&
    i.denominator > 0 &&
    i.recorded_rows === i.denominator;
  return complete ? 'COMPLETE_REGISTER' : 'PARTIAL_NOT_A_REGISTER';
}
