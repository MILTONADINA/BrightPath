/**
 * Feature 42 FR-009 / FR-010 / US-42.4: bounded, purpose-specific elevation.
 *
 * Pure decision functions; persistence lives in session-elevation.store.ts.
 * LB-06-F08: current password plus fresh TOTP, valid 15 minutes, bound to one
 * purpose. A wrong purpose, expiry, session rotation (generation change),
 * factor removal/replacement (factor version change) or explicit revocation
 * never reuses an elevation. Local biometric success, a notification
 * acceptance, SMS or email never create server elevation.
 */

/** Closed purpose catalogue named by the spec (US-42.4 "so that" clause). */
export const ELEVATION_PURPOSES = [
  'ROLE_GRANT',
  'FACTOR_CHANGE',
  'TENANT_LIFECYCLE',
] as const;
export type ElevationPurpose = (typeof ELEVATION_PURPOSES)[number];

export const ELEVATION_WINDOW_MS = 15 * 60 * 1000;

/** The only proof method that may create server elevation. */
export const ELEVATION_METHOD = 'PASSWORD_TOTP' as const;
export type ElevationProofMethod =
  | typeof ELEVATION_METHOD
  | 'BIOMETRIC_LOCAL'
  | 'NOTIFICATION_ACCEPT'
  | 'SMS_OTP'
  | 'EMAIL_OTP'
  | 'PASSWORD_ONLY';

export function isElevationPurpose(value: unknown): value is ElevationPurpose {
  return (ELEVATION_PURPOSES as readonly unknown[]).includes(value);
}

/** Only a fresh password + TOTP ceremony may create elevation. */
export function proofMethodCreatesElevation(
  method: ElevationProofMethod,
): boolean {
  return method === ELEVATION_METHOD;
}

export interface ElevationScope {
  readonly tenantId: string;
  readonly userId: string;
  readonly sessionId: string;
  readonly sessionGeneration: number;
}

export interface ElevationRecord extends ElevationScope {
  readonly purpose: string;
  readonly factorId: string;
  readonly factorVersion: number;
  readonly grantedAt: Date;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
}

export interface ElevationRequest extends ElevationScope {
  readonly purpose: ElevationPurpose;
  /** The principal's CURRENT enrolled factor; null when none is enrolled. */
  readonly currentFactor: {
    readonly id: string;
    readonly version: number;
  } | null;
}

export type ElevationDenial =
  | 'NONE'
  | 'REVOKED'
  | 'SCOPE_MISMATCH'
  | 'WRONG_PURPOSE'
  | 'SESSION_ROTATED'
  | 'FACTOR_CHANGED'
  | 'EXPIRED'
  | 'NOT_YET_VALID';

export type ElevationDecision =
  | { readonly elevated: true }
  | { readonly elevated: false; readonly reason: ElevationDenial };

/**
 * Evaluate a stored elevation for one request. Every comparison is exact; the
 * window is half-open [grantedAt, expiresAt).
 */
export function evaluateElevation(
  record: ElevationRecord | null,
  request: ElevationRequest,
  nowMs: number,
): ElevationDecision {
  const deny = (reason: ElevationDenial): ElevationDecision => ({
    elevated: false,
    reason,
  });
  if (!record) return deny('NONE');
  if (record.revokedAt !== null) return deny('REVOKED');
  if (
    record.tenantId !== request.tenantId ||
    record.userId !== request.userId ||
    record.sessionId !== request.sessionId
  )
    return deny('SCOPE_MISMATCH');
  if (record.purpose !== request.purpose) return deny('WRONG_PURPOSE');
  if (record.sessionGeneration !== request.sessionGeneration)
    return deny('SESSION_ROTATED');
  if (
    !request.currentFactor ||
    request.currentFactor.id !== record.factorId ||
    request.currentFactor.version !== record.factorVersion
  )
    return deny('FACTOR_CHANGED');
  if (nowMs < record.grantedAt.getTime()) return deny('NOT_YET_VALID');
  if (nowMs >= record.expiresAt.getTime()) return deny('EXPIRED');
  return { elevated: true };
}

/** Expiry for a grant made at `grantedAtMs`; never longer than the window. */
export function elevationExpiry(grantedAtMs: number): Date {
  return new Date(grantedAtMs + ELEVATION_WINDOW_MS);
}
