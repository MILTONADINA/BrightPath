/**
 * Audit Logger for High-Risk Actions
 * Logs role changes, fee overrides, data exports, etc.
 */

import { createClient } from "jsr:@supabase/supabase-js@2";

export interface AuditLogEntry {
  tenantId: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Log a high-risk action to the audit log
 */
export async function logAuditEvent(
  supabaseClient: ReturnType<typeof createClient>,
  entry: AuditLogEntry
): Promise<void> {
  try {
    const { error } = await supabaseClient.from("audit_logs").insert({
      tenant_id: entry.tenantId,
      user_id: entry.userId,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId,
      old_values: entry.oldValues,
      new_values: entry.newValues,
      ip_address: entry.ipAddress,
      user_agent: entry.userAgent,
      metadata: entry.metadata || {},
    });

    if (error) {
      console.error("Failed to write audit log:", error);
    }
  } catch (err) {
    console.error("Audit log error:", err);
  }
}

/**
 * Common audit actions
 */
export const AUDIT_ACTIONS = {
  // Role management
  ROLE_ASSIGNED: "role_assigned",
  ROLE_REVOKED: "role_revoked",
  ROLE_CHANGED: "role_changed",

  // Financial
  FEE_OVERRIDE: "fee_override",
  PAYMENT_MANUAL: "payment_manual",
  INVOICE_CANCELLED: "invoice_cancelled",
  REFUND_ISSUED: "refund_issued",

  // Data privacy
  DATA_EXPORTED: "data_exported",
  DATA_DELETED: "data_deleted",
  GDPR_REQUEST: "gdpr_request",

  // Security
  PASSWORD_RESET: "password_reset",
  TWO_FA_DISABLED: "two_fa_disabled",
  SESSION_TERMINATED: "session_terminated",

  // Configuration
  SETTINGS_CHANGED: "settings_changed",
  INTEGRATION_CONFIGURED: "integration_configured",

  // User management
  USER_INVITED: "user_invited",
  USER_SUSPENDED: "user_suspended",
  USER_DELETED: "user_deleted",
} as const;
