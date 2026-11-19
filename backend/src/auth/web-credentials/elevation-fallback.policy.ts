import {
  ELEVATION_METHOD,
  type ElevationPurpose,
  type ElevationProofMethod,
} from './session-elevation.policy';

/**
 * Feature 42 FR-010 (BP-BLUEPRINT-0149-R02, 0150-R02).
 *
 * When the stronger factor is unavailable the system denies elevation unless
 * that exact recovery path is approved for the purpose, principal and risk.
 * There is no automatic weaker success and no SMS or email fallback. No
 * recovery path is approved in this repository (operator-assisted reset is a
 * runbook act through the provider admin surface), so the shipped approval
 * list is empty and the outcome is DENY.
 */
export interface ApprovedElevationRecovery {
  readonly purpose: ElevationPurpose;
  readonly principalId: string;
  readonly risk: 'STANDARD' | 'HIGH';
  readonly path: string;
}

export const APPROVED_ELEVATION_RECOVERIES: readonly ApprovedElevationRecovery[] =
  Object.freeze([]);

/** Methods that are never a fallback for elevation, whatever is approved. */
const NEVER_FALLBACK: readonly ElevationProofMethod[] = [
  'SMS_OTP',
  'EMAIL_OTP',
  'NOTIFICATION_ACCEPT',
  'BIOMETRIC_LOCAL',
  'PASSWORD_ONLY',
];

export type ElevationPath =
  | { readonly outcome: 'REQUIRE'; readonly method: typeof ELEVATION_METHOD }
  | { readonly outcome: 'RECOVERY'; readonly path: string }
  | { readonly outcome: 'DENY'; readonly reason: 'STRONG_FACTOR_UNAVAILABLE' };

export function resolveElevationPath(input: {
  purpose: ElevationPurpose;
  principalId: string;
  risk: 'STANDARD' | 'HIGH';
  strongFactorAvailable: boolean;
  approved?: readonly ApprovedElevationRecovery[];
}): ElevationPath {
  if (input.strongFactorAvailable)
    return { outcome: 'REQUIRE', method: ELEVATION_METHOD };
  const approved = (input.approved ?? APPROVED_ELEVATION_RECOVERIES).find(
    (entry) =>
      entry.purpose === input.purpose &&
      entry.principalId === input.principalId &&
      entry.risk === input.risk &&
      !(NEVER_FALLBACK as readonly string[]).includes(entry.path),
  );
  return approved
    ? { outcome: 'RECOVERY', path: approved.path }
    : { outcome: 'DENY', reason: 'STRONG_FACTOR_UNAVAILABLE' };
}

/**
 * Factor enrolment or replacement binds to the exact session and principal
 * that started it. Any difference in browser session handle digest, subject,
 * tenant, session id or generation denies completion.
 */
export interface FactorEnrolmentBinding {
  readonly userId: string;
  /** null for a tenantless (platform) principal; compared exactly, never coerced. */
  readonly tenantId: string | null;
  readonly sessionId: string;
  readonly sessionGeneration: number;
  /** HMAC digest of the browser session handle (never the plaintext). */
  readonly handleDigest: string;
}

export type FactorBindingDenial =
  'SUBJECT_SWAPPED' | 'TENANT_SWAPPED' | 'BROWSER_SWAPPED' | 'STALE_SESSION';

export function checkFactorEnrolmentBinding(
  started: FactorEnrolmentBinding,
  completing: FactorEnrolmentBinding,
):
  | { readonly bound: true }
  | { readonly bound: false; readonly reason: FactorBindingDenial } {
  if (started.userId !== completing.userId)
    return { bound: false, reason: 'SUBJECT_SWAPPED' };
  if (started.tenantId !== completing.tenantId)
    return { bound: false, reason: 'TENANT_SWAPPED' };
  if (started.handleDigest !== completing.handleDigest)
    return { bound: false, reason: 'BROWSER_SWAPPED' };
  if (
    started.sessionId !== completing.sessionId ||
    started.sessionGeneration !== completing.sessionGeneration
  )
    return { bound: false, reason: 'STALE_SESSION' };
  return { bound: true };
}
