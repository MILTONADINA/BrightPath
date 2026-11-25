/**
 * BPB-TERTIARY-ATTENDANCE-CAPTURE D2 - pure capture-method gate (non-activating).
 *
 * Spec: features/feature-85-tertiary-attendance-capture.md (FR-009, FR-010).
 * No I/O. Approval values are supplied by the caller; nothing is defaulted.
 */

export const BIOMETRIC_PREREQUISITE_KINDS = [
  'legal_basis',
  'necessity_proportionality',
  'accessible_alternative',
  'template_custody',
  'retention_deletion',
  'liveness',
  'error_bias',
  'threat_model',
  'human_correction_appeal',
] as const;
export type BiometricPrerequisiteKind =
  (typeof BIOMETRIC_PREREQUISITE_KINDS)[number];

export type CaptureMethod = 'QR' | 'NFC' | 'BIOMETRIC';

/** FR-009: activation allowed only with every prerequisite approved. */
export function biometricActivationAllowed(
  approved: ReadonlyArray<BiometricPrerequisiteKind>,
): { allowed: boolean; missing: BiometricPrerequisiteKind[] } {
  const missing = BIOMETRIC_PREREQUISITE_KINDS.filter(
    (k) => !approved.includes(k),
  );
  return { allowed: missing.length === 0, missing };
}

/**
 * FR-010: each method is gated only by its own approval; a different method's
 * approval never enables it. A denial names the missing decision.
 */
export function captureMethodGate(
  method: CaptureMethod,
  approvals: {
    methods: ReadonlyArray<CaptureMethod>;
    biometricPrerequisites?: ReadonlyArray<BiometricPrerequisiteKind>;
  },
): { allowed: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!approvals.methods.includes(method)) missing.push(`${method}_operation`);
  if (method === 'BIOMETRIC') {
    missing.push(
      ...biometricActivationAllowed(approvals.biometricPrerequisites ?? [])
        .missing,
    );
  }
  return { allowed: missing.length === 0, missing };
}

/** FR-009: a match is evidence only; it commits only with live enrolment, session and scope. */
export function biometricMatchOutcome(match: {
  enrolmentActive: boolean;
  sessionActive: boolean;
  scopeValid: boolean;
}): { commitsAttendance: false; evidence: boolean } {
  return {
    commitsAttendance: false,
    evidence: match.enrolmentActive && match.sessionActive && match.scopeValid,
  };
}
