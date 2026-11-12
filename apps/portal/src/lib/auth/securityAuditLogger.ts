/**
 * Security Audit Logger
 * Logs security-related events for audit trails and compliance
 */

import { supabase } from '@/lib/auth/supabase-client'; // auth only
import { backendApi } from '@/lib/api/backendApi';
import { prodConsole } from '@/lib/production-logger';
import { isProviderAuthForbidden } from '@/lib/web-session/session-mode';
import { getBffSessionClient } from '@/lib/web-session/bff-session-client';
import {
  enqueueSecurityAudit,
  flushSecurityAuditQueue,
  type SecurityAuditPayload,
} from './securityAuditQueue';

export type SecurityEventType =
  | 'login_success'
  | 'login_failure'
  | 'logout'
  | 'password_change'
  | 'password_reset_request'
  | 'password_reset_success'
  | 'mfa_enabled'
  | 'mfa_disabled'
  | 'mfa_challenge_success'
  | 'mfa_challenge_failure'
  | 'unauthorized_access_attempt'
  | 'permission_denied'
  | 'session_expired'
  | 'account_locked'
  | 'account_unlocked'
  | 'profile_update'
  | 'role_change'
  | 'data_export'
  | 'data_deletion'
  | 'impersonation_started'
  | 'impersonation_ended'
  | 'impersonation_action';

export interface SecurityEvent {
  event_type: SecurityEventType;
  user_id?: string;
  tenant_id?: string;
  ip_address?: string;
  user_agent?: string;
  metadata?: Record<string, unknown>;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description?: string;
}

/**
 * The browser actor that owns a durable retry. Feature 42 FR-002: outside the
 * legacy mode this is the BFF principal, never a provider Auth lookup.
 */
async function resolveAuditActor(): Promise<string | null> {
  if (isProviderAuthForbidden()) {
    const state = getBffSessionClient().getState();
    return state.kind === 'authenticated' ? state.principal.userId : null;
  }
  const { data, error: authError } = await supabase.auth.getUser();
  if (authError) {
    prodConsole.warn('Could not resolve security-audit retry owner:', authError);
  }
  return data.user?.id ?? null;
}

/**
 * Log a security event to the audit trail
 */
export async function logSecurityEvent(event: SecurityEvent): Promise<void> {
  // This ID only binds a durable retry to the same browser actor; the backend
  // always derives audit attribution from the authenticated principal.
  const actorId = await resolveAuditActor();
  const userId = actorId || event.user_id;

  // Get client IP and user agent (best effort - may not always be available)
  const metadata: Record<string, unknown> = {
    ...event.metadata,
    timestamp: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    metadata.url = window.location.href;
    metadata.screen_resolution = `${window.screen.width}x${window.screen.height}`;
  }

  const payload: SecurityAuditPayload = {
    event_type: event.event_type,
    user_id: userId,
    severity: event.severity,
    description: event.description || event.event_type,
  };
  const deliver = (queued: SecurityAuditPayload) => backendApi.post('/security/events', queued);

  if (actorId) await flushSecurityAuditQueue(actorId, deliver);
  try {
    await deliver(payload);
  } catch (deliveryError) {
    // A legitimate authenticated producer must never turn a rejected/unavailable
    // endpoint into silent loss. Queue it durably for this exact actor; if durable
    // storage is also unavailable, surface the failure to the calling workflow.
    if (!actorId) throw deliveryError;
    enqueueSecurityAudit(actorId, payload);
    prodConsole.error('Security audit event queued for retry:', deliveryError);
  }

  prodConsole.log(`[SECURITY AUDIT] ${event.event_type}`, {
    severity: event.severity,
    user_id: userId,
    description: event.description,
    metadata,
  });

  if (event.severity === 'critical') {
    prodConsole.error(`[CRITICAL SECURITY EVENT] ${event.event_type}`, {
      user_id: userId,
      description: event.description,
      metadata,
    });
  }
}

/**
 * Log successful login
 */
export async function logLoginSuccess(userId: string): Promise<void> {
  await logSecurityEvent({
    event_type: 'login_success',
    user_id: userId,
    severity: 'low',
    description: 'User logged in successfully',
  });
}

/**
 * Log failed login attempt
 */
export async function logLoginFailure(identifier: string, reason: string): Promise<void> {
  await logSecurityEvent({
    event_type: 'login_failure',
    severity: 'medium',
    description: `Login failed for ${identifier}: ${reason}`,
    metadata: { identifier, reason },
  });
}

/**
 * Log logout
 */
export async function logLogout(userId: string, reason?: string): Promise<void> {
  await logSecurityEvent({
    event_type: 'logout',
    user_id: userId,
    severity: 'low',
    description: reason ? `User logged out: ${reason}` : 'User logged out',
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
    event_type: 'unauthorized_access_attempt',
    user_id: userId,
    severity: 'high',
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
    event_type: 'permission_denied',
    user_id: userId,
    severity: 'medium',
    description: `Permission denied: ${permission} on ${resource}`,
    metadata: { permission, resource },
  });
}

/**
 * Log session expiration
 */
export async function logSessionExpired(userId: string, reason: string): Promise<void> {
  await logSecurityEvent({
    event_type: 'session_expired',
    user_id: userId,
    severity: 'low',
    description: `Session expired: ${reason}`,
    metadata: { reason },
  });
}

/**
 * Log password change
 */
export async function logPasswordChange(userId: string): Promise<void> {
  await logSecurityEvent({
    event_type: 'password_change',
    user_id: userId,
    severity: 'medium',
    description: 'User changed password',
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
    event_type: enabled ? 'mfa_enabled' : 'mfa_disabled',
    user_id: userId,
    severity: 'medium',
    description: `MFA ${enabled ? 'enabled' : 'disabled'} for method: ${method}`,
    metadata: { method },
  });
}
