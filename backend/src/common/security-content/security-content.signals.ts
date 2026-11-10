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
