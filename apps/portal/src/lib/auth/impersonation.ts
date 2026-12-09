/**
 * Support impersonation — ABSENT in release 1 (FR-016, O-05-2).
 *
 * O-05-2 decided that `/auth/impersonation/*` and support/exceptional access
 * are absent from the release-1 build, not merely denied;
 * BP-SUPPORT-EXCEPTIONAL-ACCESS-001 stays disabled. This module therefore
 * makes no backend or provider call and keeps no impersonation token:
 *  - start / end throw the one generic AUTH_OPERATION_DISABLED error;
 *  - `isImpersonating` is always false and no session id exists;
 *  - `logImpersonationAction` records nothing (there is never a session);
 *  - `purgeImpersonationState` removes any stale token a previous build left in
 *    sessionStorage, so the API client can never forward one.
 * A later profile must re-specify this as a break-glass operation (O-05-2).
 */
import { AUTH_OPERATION_DISABLED } from './authService';
import { browserPurge } from './durable-auth-storage';

export const IMPERSONATION_AVAILABLE = false as const;

export interface ImpersonationSession {
  id: string;
  admin_user_id: string;
  target_user_id: string;
  target_tenant_id: string;
  reason: string;
  started_at: string;
  expires_at: string;
  ended_at: string | null;
  metadata?: Record<string, unknown>;
}

/** Removes impersonation state left by an earlier build. Never throws. */
export function purgeImpersonationState(): void {
  try {
    browserPurge.staleImpersonation();
  } catch {
    /* storage unavailable: nothing to purge */
  }
}

export async function startImpersonation(
  _targetUserId: string,
  _reason: string,
  _metadata?: Record<string, unknown>
): Promise<never> {
  throw new Error(AUTH_OPERATION_DISABLED);
}

export async function endImpersonation(_sessionId: string): Promise<never> {
  purgeImpersonationState();
  throw new Error(AUTH_OPERATION_DISABLED);
}

export function isImpersonating(): false {
  return false;
}

export function getImpersonationSessionId(): null {
  return null;
}

export async function logImpersonationAction(
  _action: string,
  _resource: string,
  _resourceId?: string,
  _metadata?: Record<string, unknown>
): Promise<void> {
  // No impersonation session can exist in release 1: nothing to record.
}
