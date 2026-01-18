/**
 * Platform Admin Impersonation Service - Backend-First Architecture
 * Allows platform admins to impersonate users for support purposes
 * All actions are logged for audit trail
 */

import { backendApi } from "@/lib/api/backendApi";
import { supabase } from "@/integrations/supabase/client";
import { logSecurityEvent } from "./securityAuditLogger";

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
  // Get current admin user (auth stays with Supabase)
  const { data: { user: adminUser } } = await supabase.auth.getUser();
  if (!adminUser) {
    throw new Error("Not authenticated");
  }

  // Use backend API to start impersonation
  const { data } = await backendApi.post<{ session: ImpersonationSession; token: string }>(
    '/auth/impersonation/start',
    {
      adminUserId: adminUser.id,
      targetUserId,
      reason,
      metadata
    }
  );

  // Store in session storage for security
  sessionStorage.setItem("impersonation_token", data.token);
  sessionStorage.setItem("impersonation_session_id", data.session.id);
  sessionStorage.setItem("original_user_id", adminUser.id);

  return data;
}

/**
 * End an impersonation session
 */
export async function endImpersonation(sessionId: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const originalUserId = sessionStorage.getItem("original_user_id");
  if (!originalUserId) return;

  try {
    await backendApi.post(`/auth/impersonation/${sessionId}/end`, {
      adminUserId: originalUserId
    });
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Failed to end impersonation session:", error);
  }

  // Clear session storage
  sessionStorage.removeItem("impersonation_token");
  sessionStorage.removeItem("impersonation_session_id");
  sessionStorage.removeItem("original_user_id");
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
    await backendApi.post(`/auth/impersonation/${sessionId}/log-action`, {
      action,
      resource,
      resourceId,
      metadata
    });
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Failed to log impersonation action:", error);
  }
}
