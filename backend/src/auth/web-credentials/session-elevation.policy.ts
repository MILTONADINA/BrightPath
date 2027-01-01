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
  // INV-AUTHZ-610: the second factor of this session for a school capability
  // that needs one. No guard of another purpose accepts it.
  'SCHOOL_DUTY',
  'PLATFORM_ROLE_GRANT',
  'PLATFORM_TENANT_LIFECYCLE',
  // ADR-007 Amendment 4 OD-RUNTIME-1: release control only (one purpose, one power).
  'PLATFORM_RELEASE_CONTROL',
] as const;
export type ElevationPurpose = (typeof ELEVATION_PURPOSES)[number];

/**
 * INV-AUTHZ-044: purposes of the platform control plane. Their elevation is
 * bound to tenant = null and only a tenant-less principal holding a live platform
 * operator grant (grant store, never a role label) may hold one; every other purpose is tenant-bound and needs a tenant.
 */
export const PLATFORM_ELEVATION_PURPOSES: readonly ElevationPurpose[] = [
  'PLATFORM_ROLE_GRANT',
  'PLATFORM_TENANT_LIFECYCLE',
  'PLATFORM_RELEASE_CONTROL',
];

/**
 * ADR-007 Amendment 4 OD-RUNTIME-1: the release-control purpose additionally
 * needs a LIVE release-owner grant (role platform_release_owner, grant store,
 * re-read at use time) on top of the platform-operator grant.
 */
export const RELEASE_CONTROL_ELEVATION_PURPOSE: ElevationPurpose =
  'PLATFORM_RELEASE_CONTROL';

/**
 * ADR-007 Amendment 4 ruling R1 (CTO-RELEASE-CONTROL-RUNTIME-002): the ONE
 * control operation a release-control or first-school step-up authorizes, named by
 * its idempotency key and evidence digest (both `sha256:<64 hex>`).
 */
export interface ReleaseControlBinding {
  readonly idempotencyKey: string;
  readonly evidenceDigest: string;
}

const BOUND_DIGEST = /^sha256:[0-9a-f]{64}$/;

/**
 * Release control requires a binding. Point 7 additionally permits one for
 * first-school lifecycle and v4 invitation role-grant step-up; their callers
 * check the exact operation and its installed-policy authority.
 */
export function releaseControlBindingRefusal(
  purpose: ElevationPurpose,
  binding: ReleaseControlBinding | null | undefined,
): 'BINDING_REQUIRED' | 'BINDING_FORBIDDEN' | null {
  if (purpose === 'PLATFORM_TENANT_LIFECYCLE' && binding == null) return null;
  if (
    purpose !== RELEASE_CONTROL_ELEVATION_PURPOSE &&
    purpose !== 'PLATFORM_TENANT_LIFECYCLE' &&
    purpose !== 'PLATFORM_ROLE_GRANT'
  )
    return binding == null ? null : 'BINDING_FORBIDDEN';
  if (purpose === 'PLATFORM_ROLE_GRANT' && binding == null) return null;
  return binding != null &&
    BOUND_DIGEST.test(binding.idempotencyKey) &&
    BOUND_DIGEST.test(binding.evidenceDigest)
    ? null
    : 'BINDING_REQUIRED';
}

/** True when the purpose is platform scope and the tenant is null, or both are tenant scope. */
export function purposeScopeMatches(
  purpose: ElevationPurpose,
  tenantId: string | null,
): boolean {
  return PLATFORM_ELEVATION_PURPOSES.includes(purpose)
    ? tenantId === null
    : tenantId !== null;
}

export const ELEVATION_WINDOW_MS = 15 * 60 * 1000;

/** ADR-007 Amendment 4 OD-RUNTIME-1: release control is fresh for 5 minutes only. */
export const RELEASE_CONTROL_ELEVATION_WINDOW_MS = 5 * 60 * 1000;

/** The freshness window of one purpose; never longer than ELEVATION_WINDOW_MS. */
export function elevationWindowMs(purpose: string): number {
  return purpose === RELEASE_CONTROL_ELEVATION_PURPOSE
    ? RELEASE_CONTROL_ELEVATION_WINDOW_MS
    : ELEVATION_WINDOW_MS;
}

/** The only proof method that may create server elevation. */
export const ELEVATION_METHOD = 'PASSWORD_TOTP' as const;
export type ElevationProofMethod =
  | typeof ELEVATION_METHOD
  | 'BIOMETRIC_LOCAL'
  | 'NOTIFICATION_ACCEPT'
  | 'SMS_OTP'
  | 'EMAIL_OTP'
  | 'PASSWORD_ONLY';

/** Only a fresh password + TOTP ceremony may create elevation. */
export function proofMethodCreatesElevation(
  method: ElevationProofMethod,
): boolean {
  return method === ELEVATION_METHOD;
}

export interface ElevationScope {
  /** null only for a platform-scope elevation (PLATFORM_ELEVATION_PURPOSES). */
  readonly tenantId: string | null;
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
  if (!purposeScopeMatches(request.purpose, request.tenantId))
    return deny('SCOPE_MISMATCH');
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
  // A stored expiry is never trusted beyond the purpose's own window.
  if (nowMs >= record.grantedAt.getTime() + elevationWindowMs(record.purpose))
    return deny('EXPIRED');
  return { elevated: true };
}

/** Expiry for a grant made at `grantedAtMs`; never longer than the purpose's window. */
export function elevationExpiry(
  grantedAtMs: number,
  purpose?: ElevationPurpose,
): Date {
  return new Date(
    grantedAtMs +
      (purpose === undefined
        ? ELEVATION_WINDOW_MS
        : elevationWindowMs(purpose)),
  );
}
