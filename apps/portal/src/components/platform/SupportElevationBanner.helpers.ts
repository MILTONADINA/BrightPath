import { backendApi } from '@/lib/api/backendApi';
import { invalidateSessionRoles } from '@/lib/auth/session-roles';
import { notifyFinanceAuthorityChanged } from '@/lib/finance-authority-cache';
import type { SupportElevationStartResponse } from './SupportElevationBanner';
import { browserStore, browserPurge } from '@/lib/auth/durable-auth-storage';

/* ---------------------------------------------------------------------------
 * Non-credential display only. Authority is bound to the HttpOnly BFF session.
 * ------------------------------------------------------------------------- */

export const SUPPORT_ELEVATION_KEYS = Object.freeze({
  sessionId: 'impersonation_session_id',
  targetName: 'impersonation_target_name',
  expiresAt: 'impersonation_expires_at',
  endIntent: 'impersonation_end_intent',
});

export function readSupportElevationExpiry(): string | null {
  try {
    return browserStore.getItem('supportExpiresAt');
  } catch {
    return null;
  }
}

export function storeSupportElevation(
  data: SupportElevationStartResponse,
  targetName: string
): void {
  browserPurge.staleImpersonation();
  browserStore.setItem('supportSessionId', data.session.id);
  browserStore.setItem('supportTargetName', targetName);
  if (data.session.expires_at) {
    browserStore.setItem('supportExpiresAt', data.session.expires_at);
  } else {
    browserStore.removeItem('supportExpiresAt');
  }
  // Impersonation start changes the effective principal: re-read the roles.
  invalidateSessionRoles();
  notifyFinanceAuthorityChanged();
}

export function clearSupportElevation(): void {
  browserPurge.staleImpersonation();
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
  let intentId = browserStore.getItem('supportEndIntent');
  if (!intentId) {
    intentId = crypto.randomUUID();
    browserStore.setItem('supportEndIntent', intentId);
  }
  await backendApi.post(
    '/auth/web-session/support-elevation/stop',
    { intent_id: intentId, elevationId: sessionId },
    { headers: { 'Idempotency-Key': intentId } }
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
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}
