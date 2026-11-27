/**
 * Feature 79 audit/observability signal names (Security, Privacy & Offline).
 * Each signal is emitted with a correlation id and NO payload. Owner and
 * runbook: docs/runbooks/security-content-headers.md (FR-017, AC-011).
 */
export const SECURITY_CONTENT_SIGNALS = Object.freeze({
  inputRejected: 'input.rejected',
  fileQuarantined: 'file.quarantined',
  fileRejected: 'file.rejected',
  redirectRefused: 'redirect.refused',
  headerEvidenceCaptured: 'header.policy.evidence.captured',
  headerPolicyFailed: 'header.policy.failed',
  payloadTooLarge: 'input.payload_too_large',
} as const);

export type SecurityContentSignal =
  (typeof SECURITY_CONTENT_SIGNALS)[keyof typeof SECURITY_CONTENT_SIGNALS];

export type SecurityContentSignalKey = keyof typeof SECURITY_CONTENT_SIGNALS;

/** Runbook that documents every feature 79 signal (one `## Signals` table). */
export const SECURITY_CONTENT_RUNBOOK =
  'docs/runbooks/security-content-headers.md';

/**
 * The runbook names this role as owner until a named security owner is
 * recorded (OWNER-GRANT-001 undecided); no person is invented here.
 */
export const SECURITY_CONTENT_SIGNAL_OWNER = 'platform security owner';

export interface SecurityContentSignalOwnership {
  /** Accountable role for triage (AC-011). */
  owner: string;
  /** Code that emits the signal, as named in the runbook table. */
  emitter: string;
  /** Runbook file and the section heading that holds the signal's row. */
  runbook: string;
  runbookSection: 'Signals';
}

const own = (emitter: string): SecurityContentSignalOwnership => ({
  owner: SECURITY_CONTENT_SIGNAL_OWNER,
  emitter,
  runbook: SECURITY_CONTENT_RUNBOOK,
  runbookSection: 'Signals',
});

/**
 * FR-017 / BP-GLOBAL-AC-011: every signal key has an owner and a runbook
 * section. Typed as a total record, so a new signal without an owner entry
 * does not compile.
 */
export const SECURITY_CONTENT_SIGNAL_OWNERSHIP: Readonly<
  Record<SecurityContentSignalKey, SecurityContentSignalOwnership>
> = Object.freeze({
  inputRejected: own('AuthorityFieldGuard'),
  fileQuarantined: own('reserved for feature 73'),
  fileRejected: own('admitUploadOrThrow'),
  redirectRefused: own('RedirectAllowlistService'),
  headerEvidenceCaptured: own('ResponsePolicyEvidenceService'),
  headerPolicyFailed: own('ResponsePolicyEvidenceService'),
  payloadTooLarge: own('body-cap middleware'),
});
