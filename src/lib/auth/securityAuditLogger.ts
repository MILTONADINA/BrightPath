/**
 * Security Audit Logger
 * Logs security-related events for audit trails and compliance
 */

import { supabase } from "@/integrations/supabase/client";
import { prodConsole } from "@/lib/production-logger";

export type SecurityEventType =
  | "login_success"
  | "login_failure"
  | "logout"
  | "password_change"
  | "password_reset_request"
  | "password_reset_success"
  | "mfa_enabled"
  | "mfa_disabled"
  | "mfa_challenge_success"
  | "mfa_challenge_failure"
  | "unauthorized_access_attempt"
  | "permission_denied"
  | "session_expired"
  | "account_locked"
  | "account_unlocked"
  | "profile_update"
  | "role_change"
  | "data_export"
  | "data_deletion"
  | "impersonation_started"
  | "impersonation_ended"
  | "impersonation_action";

export interface SecurityEvent {
  event_type: SecurityEventType;
  user_id?: string;
  tenant_id?: string;
  ip_address?: string;
  user_agent?: string;
  metadata?: Record<string, unknown>;
  severity: "low" | "medium" | "high" | "critical";
  description?: string;
}

/**
 * Log a security event to the audit trail
 */
export async function logSecurityEvent(event: SecurityEvent): Promise<void> {
  try {
    // Get current user context if not provided
    const { data: { user } } = await supabase.auth.getUser();
    const userId = event.user_id || user?.id;

    // Get tenant ID from profile if not provided
    let tenantId = event.tenant_id;
    if (userId && !tenantId) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", userId)
        .maybeSingle();

      tenantId = profile?.tenant_id;
    }

    // Get client IP and user agent (best effort - may not always be available)
    const metadata: Record<string, any> = {
      ...(event.metadata || {}),
      timestamp: new Date().toISOString(),
    };

    if (typeof window !== 'undefined') {
      metadata.url = window.location.href;
      metadata.screen_resolution = `${window.screen.width}x${window.screen.height}`;
    }

    // Log to database (if security_audit_log table exists)
    try {
      await (supabase as any)
        .from("security_audit_log")
        .insert({
          event_type: event.event_type,
          user_id: userId || null,
          tenant_id: tenantId || null,
          ip_address: event.ip_address || null,
          user_agent: event.user_agent || (typeof navigator !== 'undefined' ? navigator.userAgent : ''),
          metadata,
          severity: event.severity,
          description: event.description || '',
        });
    } catch (dbError) {
      // Table might not exist yet - log to console
      prodConsole.warn("Security audit log table not available:", dbError);
    }

    // Log to console in development
    prodConsole.log(`[SECURITY AUDIT] ${event.event_type}`, {
      severity: event.severity,
      user_id: userId,
      description: event.description,
      metadata,
    });

    // For critical events, also log to external monitoring (Sentry, etc.)
    if (event.severity === "critical") {
      prodConsole.error(`[CRITICAL SECURITY EVENT] ${event.event_type}`, {
        user_id: userId,
        description: event.description,
        metadata,
      });
    }
  } catch (error) {
    // Never throw - logging errors should not break the app
    prodConsole.error("Failed to log security event:", error);
  }
}

/**
 * Log successful login
 */
export async function logLoginSuccess(userId: string): Promise<void> {
  await logSecurityEvent({
    event_type: "login_success",
    user_id: userId,
    severity: "low",
    description: "User logged in successfully",
  });
}

/**
 * Log failed login attempt
 */
export async function logLoginFailure(identifier: string, reason: string): Promise<void> {
  await logSecurityEvent({
    event_type: "login_failure",
    severity: "medium",
    description: `Login failed for ${identifier}: ${reason}`,
    metadata: { identifier, reason },
  });
}

/**
 * Log logout
 */
export async function logLogout(userId: string, reason?: string): Promise<void> {
  await logSecurityEvent({
    event_type: "logout",
    user_id: userId,
    severity: "low",
    description: reason ? `User logged out: ${reason}` : "User logged out",
    metadata: { reason },
  });
}

/**
 * Log unauthorized access attempt
 */
export async function logUnauthorizedAccess(
  userId: string,
  resource: string,
  action: string
): Promise<void> {
  await logSecurityEvent({
    event_type: "unauthorized_access_attempt",
    user_id: userId,
    severity: "high",
    description: `Unauthorized access attempt: ${action} on ${resource}`,
    metadata: { resource, action },
  });
}

/**
 * Log permission denied
 */
export async function logPermissionDenied(
  userId: string,
  permission: string,
  resource: string
): Promise<void> {
  await logSecurityEvent({
    event_type: "permission_denied",
    user_id: userId,
    severity: "medium",
    description: `Permission denied: ${permission} on ${resource}`,
    metadata: { permission, resource },
  });
}

/**
 * Log session expiration
 */
export async function logSessionExpired(userId: string, reason: string): Promise<void> {
  await logSecurityEvent({
    event_type: "session_expired",
    user_id: userId,
    severity: "low",
    description: `Session expired: ${reason}`,
    metadata: { reason },
  });
}

/**
 * Log password change
 */
export async function logPasswordChange(userId: string): Promise<void> {
  await logSecurityEvent({
    event_type: "password_change",
    user_id: userId,
    severity: "medium",
    description: "User changed password",
  });
}

/**
 * Log MFA status change
 */
export async function logMFAStatusChange(
  userId: string,
  enabled: boolean,
  method: string
): Promise<void> {
  await logSecurityEvent({
    event_type: enabled ? "mfa_enabled" : "mfa_disabled",
    user_id: userId,
    severity: "medium",
    description: `MFA ${enabled ? "enabled" : "disabled"} for method: ${method}`,
    metadata: { method },
  });
}

