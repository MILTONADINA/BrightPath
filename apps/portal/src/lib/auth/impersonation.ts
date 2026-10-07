/**
 * Platform Admin Impersonation Service - Backend-First Architecture
 * Allows platform admins to impersonate users for support purposes
 * All actions are logged for audit trail
 */

import { backendApi } from "@/lib/api/backendApi";
import { isBffWebSessionMode } from "@/lib/auth/web-session/mode";
import { WebSessionCeremonyUnavailableError } from "@/lib/auth/web-session/supabase-guard";
import { supabase } from "@/lib/auth/supabase-client";
import { notifyFinanceAuthorityChanged } from "@/lib/finance-authority-cache";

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

/**
 * Start an impersonation session
 * Only platform admins can impersonate
 */
export async function startImpersonation(
  targetUserId: string,
  reason: string,
  metadata?: Record<string, unknown>
): Promise<{ session: ImpersonationSession; token: string }> {
  // The impersonation context rides the legacy Bearer path only; it is an open
  // ADR-005 ceremony in web-session mode, so never start one there.
  if (isBffWebSessionMode()) throw new WebSessionCeremonyUnavailableError("impersonation");
  // Get current admin user (auth stays with Supabase)
  const { data: { user: adminUser }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!adminUser) {
    throw new Error("Not authenticated");
  }

  // Use backend API to start impersonation.
  // StartImpersonationDto whitelists ONLY { targetUserId, reason }; the admin is
  // derived server-side from the JWT (req.user.sub). Any extra key (adminUserId,
  // metadata) is rejected by the global forbidNonWhitelisted ValidationPipe (400),
  // which would make the whole impersonation feature dead. The `metadata` param is
  // kept in the signature for caller compatibility but is intentionally not sent.
  void metadata;
  const { data } = await backendApi.post<{ session: ImpersonationSession; token: string }>(
    '/auth/impersonation/start',
    {
      targetUserId,
      reason
    }
  );

  // Store in session storage for security
  sessionStorage.setItem("impersonation_token", data.token);
  sessionStorage.setItem("impersonation_session_id", data.session.id);
  sessionStorage.setItem("original_user_id", adminUser.id);
  notifyFinanceAuthorityChanged();

  return data;
}

/**
 * End an impersonation session
 */
export async function endImpersonation(sessionId: string): Promise<void> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Not authenticated");

  const originalUserId = sessionStorage.getItem("original_user_id");
  if (!originalUserId) throw new Error("Impersonation session state is missing");

  // EndImpersonationDto whitelists only an optional `notes` string; the admin is
  // derived server-side from the JWT. Keep local impersonation state until the
  // authoritative end transition succeeds so a failed request remains retryable.
  await backendApi.post(`/auth/impersonation/${sessionId}/end`, {});

  // Clear session storage
  sessionStorage.removeItem("impersonation_token");
  sessionStorage.removeItem("impersonation_session_id");
  sessionStorage.removeItem("original_user_id");
  notifyFinanceAuthorityChanged();
}

/**
 * Check if current session is an impersonation
 */
export function isImpersonating(): boolean {
  return !!sessionStorage.getItem("impersonation_token");
}

/**
 * Get current impersonation session ID
 */
export function getImpersonationSessionId(): string | null {
  return sessionStorage.getItem("impersonation_session_id");
}

/** Max length of LogImpersonationActionDto.details (mirrors backend @MaxLength). */
const ACTION_DETAILS_MAX_LENGTH = 2000;

/**
 * Build the whitelisted `details` string for a log-action call from the
 * resource/resourceId/metadata context the caller supplied. Returns undefined
 * when there is nothing to record.
 */
function buildActionDetails(
  resource: string,
  resourceId?: string,
  metadata?: Record<string, unknown>
): string | undefined {
  const parts: string[] = [];
  if (resource) {
    parts.push(resourceId ? `${resource}:${resourceId}` : resource);
  }
  if (metadata && Object.keys(metadata).length > 0) {
    parts.push(JSON.stringify(metadata));
  }
  if (parts.length === 0) return undefined;
  return parts.join(' ').slice(0, ACTION_DETAILS_MAX_LENGTH);
}

/**
 * Log an action during impersonation
 */
export async function logImpersonationAction(
  action: string,
  resource: string,
  resourceId?: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  const sessionId = getImpersonationSessionId();
  if (!sessionId) return;

  try {
    // LogImpersonationActionDto whitelists ONLY { action, details? }. The
    // resource/resourceId/metadata context is folded into a single `details`
    // string (capped at the DTO's @MaxLength(2000)) so nothing is lost while
    // the non-whitelisted keys are dropped (otherwise forbidNonWhitelisted 400s).
    const details = buildActionDetails(resource, resourceId, metadata);
    await backendApi.post(`/auth/impersonation/${sessionId}/log-action`, {
      action,
      ...(details ? { details } : {})
    });
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Failed to log impersonation action:", error);
  }
}
