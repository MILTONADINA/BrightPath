import { backendApi } from "@/lib/api/backendApi";
import { invalidateSessionRoles } from "@/lib/auth/session-roles";
import { notifyFinanceAuthorityChanged } from "@/lib/finance-authority-cache";
import type { SupportElevationStartResponse } from "./SupportElevationBanner";

/* ---------------------------------------------------------------------------
 * Session-scoped elevation state (same sessionStorage keys as
 * lib/auth/impersonation.ts, plus the mandatory server expiry).
 * ------------------------------------------------------------------------- */

export const SUPPORT_ELEVATION_KEYS = Object.freeze({
  token: "impersonation_token",
  sessionId: "impersonation_session_id",
  originalUserId: "original_user_id",
  targetName: "impersonation_target_name",
  expiresAt: "impersonation_expires_at",
  endIntent: "impersonation_end_intent",
});

export function readSupportElevationExpiry(): string | null {
  try {
    return sessionStorage.getItem(SUPPORT_ELEVATION_KEYS.expiresAt);
  } catch {
    return null;
  }
}

export function storeSupportElevation(data: SupportElevationStartResponse, targetName: string): void {
  sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.token, data.token);
  sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.sessionId, data.session.id);
  if (data.session.admin_id) {
    sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.originalUserId, data.session.admin_id);
  }
  sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.targetName, targetName);
  if (data.session.expires_at) {
    sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.expiresAt, data.session.expires_at);
  } else {
    sessionStorage.removeItem(SUPPORT_ELEVATION_KEYS.expiresAt);
  }
  // Impersonation start changes the effective principal: re-read the roles.
  invalidateSessionRoles();
  notifyFinanceAuthorityChanged();
}

export function clearSupportElevation(): void {
  for (const key of Object.values(SUPPORT_ELEVATION_KEYS)) sessionStorage.removeItem(key);
  // Impersonation end: the elevated roles must not linger in the session read.
  invalidateSessionRoles();
  notifyFinanceAuthorityChanged();
}

/**
 * Ends the support session. Idempotent: the Idempotency-Key header and body
 * intent_id are the same value and survive a retry of the same end intent.
 * Local state is cleared only after the authoritative end succeeds.
 */
export async function endSupportElevation(sessionId: string): Promise<void> {
  let intentId = sessionStorage.getItem(SUPPORT_ELEVATION_KEYS.endIntent);
  if (!intentId) {
    intentId = crypto.randomUUID();
    sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.endIntent, intentId);
  }
  await backendApi.post(
    `/auth/impersonation/${encodeURIComponent(sessionId)}/end`,
    { intent_id: intentId },
    { headers: { "Idempotency-Key": intentId } },
  );
  clearSupportElevation();
}

/* ---------------------------------------------------------------------------
 * Pure time helpers
 * ------------------------------------------------------------------------- */

/** Milliseconds remaining; 0 when expired, missing or unparseable. */
export function remainingMs(expiresAt: string | null | undefined, now: number): number {
  if (!expiresAt) return 0;
  const end = Date.parse(expiresAt);
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, end - now);
}

export function formatRemaining(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}
