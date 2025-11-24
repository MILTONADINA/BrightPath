/**
 * Platform Admin Impersonation Service
 * Allows platform admins to impersonate users for support purposes
 * All actions are logged for audit trail
 */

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
  // Get current admin user
  const { data: { user: adminUser } } = await supabase.auth.getUser();
  if (!adminUser) {
    throw new Error("Not authenticated");
  }

  // Verify admin has platform_admin role
  const { data: adminProfile } = await supabase
    .from("profiles")
    .select("role, tenant_id")
    .eq("id", adminUser.id)
    .single();

  if (adminProfile?.role !== "platform_admin") {
    throw new Error("Only platform admins can impersonate users");
  }

  // Get target user's tenant
  const { data: targetProfile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", targetUserId)
    .single();

  if (!targetProfile) {
    throw new Error("Target user not found");
  }

  // Create impersonation session
  const expiresAt = new Date();
  expiresAt.setMinutes(expiresAt.getMinutes() + 30); // 30-minute session

  const { data: session, error } = await (supabase as any)
    .from("impersonation_sessions")
    .insert({
      admin_user_id: adminUser.id,
      target_user_id: targetUserId,
      target_tenant_id: targetProfile.tenant_id,
      reason,
      expires_at: expiresAt.toISOString(),
      metadata: metadata || {},
    })
    .select()
    .single();

  if (error) throw error;

  // Log security event
  await logSecurityEvent({
    event_type: "impersonation_started",
    user_id: adminUser.id,
    tenant_id: adminProfile.tenant_id,
    severity: "high",
    description: `Platform admin started impersonation session for user ${targetUserId}. Reason: ${reason}`,
    metadata: {
      target_user_id: targetUserId,
      target_tenant_id: targetProfile.tenant_id,
      session_id: session.id,
      reason,
      ...metadata,
    },
  });

  // Generate impersonation token (stored in session storage, not localStorage for security)
  const token = `impersonate_${session.id}_${Date.now()}`;
  sessionStorage.setItem("impersonation_token", token);
  sessionStorage.setItem("impersonation_session_id", session.id);
  sessionStorage.setItem("original_user_id", adminUser.id);

  return { session: session as ImpersonationSession, token };
}

/**
 * End an impersonation session
 */
export async function endImpersonation(sessionId: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const originalUserId = sessionStorage.getItem("original_user_id");
  if (!originalUserId) return;

  // Update session
  const { error } = await supabase
    .from("impersonation_sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("id", sessionId);

  if (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Failed to end impersonation session:", error);
  }

  // Log security event
  const { data: session } = await supabase
    .from("impersonation_sessions")
    .select("target_user_id, target_tenant_id, reason")
    .eq("id", sessionId)
    .single();

  if (session) {
    await logSecurityEvent({
      event_type: "impersonation_ended",
      user_id: originalUserId,
      tenant_id: undefined,
      severity: "high",
      description: `Platform admin ended impersonation session for user ${session.target_user_id}`,
      metadata: {
        session_id: sessionId,
        target_user_id: session.target_user_id,
        target_tenant_id: session.target_tenant_id,
      },
    });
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

  const { data: session } = await supabase
    .from("impersonation_sessions")
    .select("admin_user_id, target_user_id, target_tenant_id")
    .eq("id", sessionId)
    .single();

  if (!session) return;

  // Log to audit trail
  await supabase.from("audit_logs").insert({
    tenant_id: session.target_tenant_id,
    user_id: session.admin_user_id, // Log as admin, not target user
    action: `[IMPERSONATION] ${action}`,
    entity_type: resource,
    entity_id: resourceId,
    metadata: {
      impersonation_session_id: sessionId,
      target_user_id: session.target_user_id,
      ...metadata,
    },
  });

  // Also log to security audit
  await logSecurityEvent({
    event_type: "impersonation_action",
    user_id: session.admin_user_id || undefined,
    tenant_id: session.target_tenant_id || undefined,
    severity: "medium",
    description: `Action performed during impersonation: ${action} on ${resource}`,
    metadata: {
      session_id: sessionId,
      target_user_id: session.target_user_id,
      action,
      resource,
      resource_id: resourceId,
      ...metadata,
    },
  });
}

