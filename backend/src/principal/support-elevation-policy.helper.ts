import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 37 FR-013 / FR-014 / US-37.5 (BP-SUPPORT-EXCEPTIONAL-ACCESS-001).
 *
 * Exceptional support access is a separate catalogued operation that needs an
 * exact purpose, an approved target scope and an unexpired elevation. In
 * FIRST_SCHOOL_PORTAL_V1 the row is DISABLED (LB-06-F09): there is no product
 * operation (no POST /support/elevations route; O-53-4 makes an operation
 * outside the release absent), no elevation can be issued, and every
 * cross-tenant read attempt is denied with SUPPORT.ELEVATION.REQUIRED and
 * audited without payload. This file is the single decision point so the
 * denial and the absence are provable.
 */
export const SUPPORT_ELEVATION_ENABLED = false as const;

/** The disabled capability. No role label implies it (deny-by-default). */
export const SUPPORT_ACCESS_ELEVATE_CAPABILITY = 'support.access.elevate';

export interface SupportElevation {
  operator_id: string;
  purpose: string;
  target_tenant_id: string;
  target_scope_kind: 'TENANT' | 'SCHOOL';
  target_organization_id: string | null;
  expires_at: Date;
  approved_by: string | null;
}

export interface CrossTenantReadAttempt {
  actorId: string;
  /** The actor's own tenant (null for the global operator). */
  actorTenantId: string | null;
  targetTenantId: string;
  targetOrganizationId: string | null;
  /** Exact purpose stated by the actor, if any. */
  purpose: string | null;
}

export type ElevationDenialReason =
  | 'ROW_DISABLED'
  | 'NO_ELEVATION'
  | 'PURPOSE_MISMATCH'
  | 'SCOPE_MISMATCH'
  | 'NOT_APPROVED'
  | 'EXPIRED';

export type ElevationDecision =
  | { allowed: true }
  | { allowed: false; reason: ElevationDenialReason };

/**
 * Pure decision. Even a complete, approved, unexpired elevation is denied
 * while the row is disabled; the remaining checks define the contract the
 * row must meet if it is ever enabled by a new decision (LB-06-F09 reversal).
 */
export function evaluateSupportElevation(
  attempt: CrossTenantReadAttempt,
  elevation: SupportElevation | null,
  nowMs: number,
  enabled: boolean = SUPPORT_ELEVATION_ENABLED,
): ElevationDecision {
  if (!enabled) return { allowed: false, reason: 'ROW_DISABLED' };
  if (!elevation || elevation.operator_id !== attempt.actorId) {
    return { allowed: false, reason: 'NO_ELEVATION' };
  }
  if (!elevation.approved_by || elevation.approved_by === attempt.actorId) {
    return { allowed: false, reason: 'NOT_APPROVED' };
  }
  if (!attempt.purpose || attempt.purpose !== elevation.purpose) {
    return { allowed: false, reason: 'PURPOSE_MISMATCH' };
  }
  if (
    elevation.target_tenant_id !== attempt.targetTenantId ||
    (elevation.target_scope_kind === 'SCHOOL' &&
      elevation.target_organization_id !== attempt.targetOrganizationId)
  ) {
    return { allowed: false, reason: 'SCOPE_MISMATCH' };
  }
  if (elevation.expires_at.getTime() <= nowMs) {
    return { allowed: false, reason: 'EXPIRED' };
  }
  return { allowed: true };
}

/** Denial audit fact: reason code only, never ids of protected objects. */
export interface ElevationDenialAudit {
  action: 'support.elevation.denied';
  resource_type: 'support_elevation';
  reason: ElevationDenialReason;
}

const logger = new Logger('SupportElevationPolicy');

/**
 * Deny a cross-tenant read unless the elevation decision allows it. The
 * denial is handed to `recordDenial` (awaited, so an unrecorded denial still
 * denies) and the thrown error carries no target ids or payload.
 */
export async function assertCrossTenantReadAllowed(
  attempt: CrossTenantReadAttempt,
  elevation: SupportElevation | null,
  nowMs: number,
  recordDenial: (fact: ElevationDenialAudit) => Promise<void>,
): Promise<void> {
  if (attempt.actorTenantId === attempt.targetTenantId) return;
  const decision = evaluateSupportElevation(attempt, elevation, nowMs);
  if (decision.allowed) return;
  try {
    await recordDenial({
      action: 'support.elevation.denied',
      resource_type: 'support_elevation',
      reason: decision.reason,
    });
  } catch {
    logger.error('Support elevation denial could not be audited');
  }
  logger.warn(`Cross-tenant read denied: ${decision.reason}`);
  throw new DomainException(
    ErrorCode.SUPPORT_ELEVATION_REQUIRED,
    'This read needs an approved, unexpired support elevation for its exact purpose and scope.',
  );
}

/**
 * FR-013: an export running under an elevation re-checks before every chunk.
 * When the elevation has expired the export stops new disclosure and the
 * access owner is alerted; already-sent chunks are not re-sent.
 */
export async function guardExportChunk(
  attempt: CrossTenantReadAttempt,
  elevation: SupportElevation | null,
  nowMs: number,
  alertAccessOwner: (reason: ElevationDenialReason) => Promise<void>,
  enabled: boolean = SUPPORT_ELEVATION_ENABLED,
): Promise<boolean> {
  const decision = evaluateSupportElevation(attempt, elevation, nowMs, enabled);
  if (decision.allowed) return true;
  await alertAccessOwner(decision.reason);
  return false;
}
