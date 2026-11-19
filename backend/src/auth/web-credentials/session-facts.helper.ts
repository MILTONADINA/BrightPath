import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Feature 42 FR-011 / US-42.5 (BP-SESSION-LIST-001): privacy-safe session
 * facts with opaque revoke references.
 *
 * A fact exposes only: an opaque revoke reference, the surface (portal BFF or
 * device), a coarse device class and hour-truncated times. Never an IP
 * address, raw user agent, device_info, raw row id, session token, handle or
 * digest. The reference is an HMAC over (principal, surface, row id) with a
 * server key, so it is opaque, stable for one principal and useless for
 * another: a reference is resolved ONLY against the requesting principal's
 * own bounded session list, so a foreign reference resolves to nothing (404).
 *
 * The list/revoke routes are not enabled in FIRST_SCHOOL_PORTAL_V1 (P3; O-26-6
 * scopes release 1 to self logout and revoke-all). This module is the
 * projection those routes must use.
 */
export const SESSION_FACTS_PAGE_LIMIT = 100;

export type SessionSurface = 'PORTAL' | 'DEVICE';
export type DeviceClass = 'DESKTOP' | 'MOBILE' | 'TABLET' | 'UNKNOWN';

export interface SessionFact {
  readonly ref: string;
  readonly surface: SessionSurface;
  readonly deviceClass: DeviceClass;
  /** ISO hour (minutes/seconds zeroed, UTC). */
  readonly startedHour: string | null;
  readonly lastActiveHour: string | null;
  readonly current: boolean;
}

export interface SessionSourceRow {
  readonly id: string;
  readonly surface: SessionSurface;
  readonly userAgent: string | null;
  readonly startedAt: Date | null;
  readonly lastActiveAt: Date | null;
}

export function coarseDeviceClass(userAgent: string | null): DeviceClass {
  if (!userAgent) return 'UNKNOWN';
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|kindle|silk/.test(ua)) return 'TABLET';
  if (/mobi|iphone|android|dart\//.test(ua)) return 'MOBILE';
  if (/windows|macintosh|x11|linux|cros/.test(ua)) return 'DESKTOP';
  return 'UNKNOWN';
}

export function coarseHour(value: Date | null): string | null {
  if (!value || Number.isNaN(value.getTime())) return null;
  const hour = new Date(value.getTime());
  hour.setUTCMinutes(0, 0, 0);
  return hour.toISOString();
}

export function sessionRevokeRef(
  key: Buffer,
  principalId: string,
  surface: SessionSurface,
  rowId: string,
): string {
  if (key.length < 32) throw new Error('Session reference key is too short');
  return createHmac('sha256', key)
    .update(
      `bp.session-ref.v1\u0000${principalId}\u0000${surface}\u0000${rowId}`,
    )
    .digest('base64url');
}

export function toSessionFacts(
  key: Buffer,
  principalId: string,
  rows: readonly SessionSourceRow[],
  currentRowId: string | null,
): SessionFact[] {
  return rows.slice(0, SESSION_FACTS_PAGE_LIMIT).map((row) => ({
    ref: sessionRevokeRef(key, principalId, row.surface, row.id),
    surface: row.surface,
    deviceClass: coarseDeviceClass(row.userAgent),
    startedHour: coarseHour(row.startedAt),
    lastActiveHour: coarseHour(row.lastActiveAt),
    current: currentRowId !== null && row.id === currentRowId,
  }));
}

/**
 * Resolve an opaque reference among the principal's OWN rows only. Returns
 * null (caller answers 404) for a malformed, foreign or stale reference.
 */
export function resolveSessionRevokeRef(
  key: Buffer,
  principalId: string,
  ownRows: readonly Pick<SessionSourceRow, 'id' | 'surface'>[],
  ref: string,
): Pick<SessionSourceRow, 'id' | 'surface'> | null {
  if (!/^[A-Za-z0-9_-]{43}$/.test(ref)) return null;
  const wanted = Buffer.from(ref);
  for (const row of ownRows.slice(0, SESSION_FACTS_PAGE_LIMIT)) {
    const candidate = Buffer.from(
      sessionRevokeRef(key, principalId, row.surface, row.id),
    );
    if (
      candidate.length === wanted.length &&
      timingSafeEqual(candidate, wanted)
    )
      // Exactly the identity of the row (the declared Pick), never the
      // user-agent or activity facts of the source row.
      return { id: row.id, surface: row.surface };
  }
  return null;
}

/**
 * A security actor listing ANOTHER principal's sessions needs explicit scope
 * (a capability for exactly the target's tenant), a non-empty reason and an
 * audit record written by the caller in the same transaction as the read
 * receipt. Capability grants are deny-by-default (OWNER-GRANT-001 undecided),
 * so no actor currently holds `hasScopeCapability`.
 */
export type SecurityActorListDecision = 'ALLOW' | 'DENY_SCOPE' | 'DENY_REASON';

export function securityActorListDecision(input: {
  readonly actorTenantId: string | null;
  /** The target's actual tenant; null means no tenant is carried. */
  readonly targetTenantId: string | null;
  readonly hasScopeCapability: boolean;
  readonly reason?: string | null;
}): SecurityActorListDecision {
  if (
    !input.hasScopeCapability ||
    input.actorTenantId === null ||
    input.targetTenantId === null ||
    input.actorTenantId !== input.targetTenantId
  )
    return 'DENY_SCOPE';
  const reason = (input.reason ?? '').trim();
  if (reason.length === 0 || reason.length > 500) return 'DENY_REASON';
  return 'ALLOW';
}
