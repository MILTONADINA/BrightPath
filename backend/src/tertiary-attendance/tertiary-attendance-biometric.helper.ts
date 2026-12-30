import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-009 / US-85.8: biometric attendance stays disabled until every prerequisite is
 * approved; removing any one keeps activation denied. A match is separate evidence and
 * never commits attendance by itself.
 */
export const BIOMETRIC_PREREQUISITES = [
  'legalBasis',
  'necessityProportionality',
  'accessibleAlternative',
  'templateCustody',
  'retentionDeletion',
  'livenessErrorBiasEvidence',
  'deviceProviderThreatModel',
  'humanCorrectionAppeal',
] as const;
export type BiometricPrerequisite = (typeof BIOMETRIC_PREREQUISITES)[number];

export interface BiometricActivationVerdict {
  allowed: boolean;
  code: ErrorCode | null;
  missing: BiometricPrerequisite[];
}

export function biometricActivationAllowed(
  prereqs: Partial<Record<BiometricPrerequisite, boolean>> | null | undefined,
): BiometricActivationVerdict {
  const missing = BIOMETRIC_PREREQUISITES.filter((p) => prereqs?.[p] !== true);
  return {
    allowed: missing.length === 0,
    code:
      missing.length === 0
        ? null
        : ErrorCode.TERTIARY_ATTENDANCE_BIOMETRIC_PREREQUISITE_MISSING,
    missing,
  };
}

export interface BiometricMatch {
  matched: boolean;
  enrolmentActive: boolean;
  sessionActive: boolean;
  scopeCurrent: boolean;
  /** Raw templates must never travel in an attendance or telemetry payload. */
  payload?: Record<string, unknown>;
}

export interface BiometricMatchOutcome {
  commitsAttendance: false;
  retainEvidence: boolean;
  reject: boolean;
  reason: string | null;
}

const TEMPLATE_KEYS = [
  'template',
  'rawTemplate',
  'biometricTemplate',
  'embedding',
];

export function evaluateBiometricMatch(
  m: BiometricMatch,
): BiometricMatchOutcome {
  const leaksTemplate = TEMPLATE_KEYS.some(
    (k) => m.payload !== undefined && k in m.payload,
  );
  if (leaksTemplate) {
    return {
      commitsAttendance: false,
      retainEvidence: false,
      reject: true,
      reason: 'raw_template_in_payload',
    };
  }
  if (!m.enrolmentActive) {
    return {
      commitsAttendance: false,
      retainEvidence: true,
      reject: true,
      reason: 'enrolment_revoked',
    };
  }
  if (!m.sessionActive) {
    return {
      commitsAttendance: false,
      retainEvidence: true,
      reject: true,
      reason: 'session_inactive',
    };
  }
  if (!m.scopeCurrent) {
    return {
      commitsAttendance: false,
      retainEvidence: true,
      reject: true,
      reason: 'scope_revoked',
    };
  }
  // A valid match is evidence for review, never a decision.
  return {
    commitsAttendance: false,
    retainEvidence: m.matched,
    reject: false,
    reason: null,
  };
}
