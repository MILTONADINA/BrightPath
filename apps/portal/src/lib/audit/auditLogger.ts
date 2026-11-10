/**
 * Audit Logger
 * Centralized utility for logging business operations to audit_logs table
 */

import { supabase } from "@/lib/auth/supabase-client"; // auth only
import { backendApi } from "@/lib/api/backendApi";
import { prodConsole } from "@/lib/production-logger";

export interface AuditLogEntry {
  action: string;
  entity_type?: string;
  entityType?: string; // Alias for entity_type
  entity_id?: string | null;
  entityId?: string | null; // Alias for entity_id
  old_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  details?: Record<string, unknown> | null; // Alias for metadata
  user_id?: string | null;
  userId?: string | null; // Alias for user_id
  tenant_id?: string | null;
  tenantId?: string | null; // Alias for tenant_id
  ip_address?: string | null;
  user_agent?: string | null;
  description?: string | null; // Human-readable summary; folded into the security event by logAuditEvent
}


/**
 * Log an audit event
 * Automatically captures user context, tenant, and browser info
 */
export async function logAuditEvent(entry: AuditLogEntry): Promise<void> {
  try {
    // Normalize camelCase aliases to snake_case
    const normalizedEntry = {
      ...entry,
      user_id: entry.user_id || entry.userId,
      tenant_id: entry.tenant_id || entry.tenantId,
      entity_type: entry.entity_type || entry.entityType || "unknown",
      entity_id: entry.entity_id || entry.entityId,
      metadata: entry.metadata || entry.details,
    };

    // Get current user context if not provided (auth call - allowed)
    const authResult = await supabase.auth.getUser();
    if (authResult.error) {
      prodConsole.warn("Audit user lookup failed; persisting without a client user id:", authResult.error);
    }
    const user = authResult.error ? null : authResult.data.user;
    const userId = normalizedEntry.user_id || user?.id;

    // Persist via the security events endpoint (POST /security/events,
    // LogSecurityEventDto). Was POST /security/audit-log — no such route, so
    // every resource audit 404'd. There is no resource-diff audit-write
    // endpoint and the ValidationPipe runs forbidNonWhitelisted, so the
    // resource context is folded into event_type + description; tenant_id and
    // user_id are derived server-side from the JWT.
    const resource = normalizedEntry.entity_id
      ? `${normalizedEntry.entity_type} ${normalizedEntry.entity_id}`
      : normalizedEntry.entity_type;
    await backendApi.post("/security/events", {
      event_type: normalizedEntry.action,
      user_id: userId,
      severity: "low",
      description: `${normalizedEntry.action} on ${resource}`,
    }).catch((err) => {
      // Log error but don't throw - audit logging should not break the app
      prodConsole.error("Failed to log audit event:", err);
    });
  } catch (error) {
    // Never throw - audit logging errors should not break the app
    prodConsole.error("Error in audit logger:", error);
  }
}

/**
 * Log grade release action
 */
export async function logGradeRelease(
  assessmentId: string,
  assessmentName: string,
  classId?: string
): Promise<void> {
  await logAuditEvent({
    action: "grade_release",
    entity_type: "assessment",
    entity_id: assessmentId,
    new_values: {
      status: "released",
      released_at: new Date().toISOString(),
    },
    metadata: {
      assessment_name: assessmentName,
      class_id: classId,
    },
  });
}

/**
 * Log grade verification action
 */
export async function logGradeVerification(
  assessmentId: string,
  verifierRole: "hod" | "exam_officer",
  assessmentName: string
): Promise<void> {
  await logAuditEvent({
    action: `grade_verification_${verifierRole}`,
    entity_type: "assessment",
    entity_id: assessmentId,
    new_values: {
      verified_by: verifierRole,
      verified_at: new Date().toISOString(),
    },
    metadata: {
      assessment_name: assessmentName,
    },
  });
}

/**
 * Log payment processing action
 */
export async function logPaymentProcessing(
  paymentId: string,
  invoiceId: string | undefined,
  // Money that crossed an @IsExactMoney wire boundary arrives as an exact
  // decimal string; log it verbatim rather than re-parsing it to a float.
  amount: unknown,
  paymentMethod: string,
  transactionId?: string
): Promise<void> {
  await logAuditEvent({
    action: "payment_processed",
    entity_type: "payment",
    entity_id: paymentId,
    new_values: {
      invoice_id: invoiceId,
      amount,
      payment_method: paymentMethod,
      status: "completed",
      transaction_id: transactionId,
    },
    metadata: {
      invoice_id: invoiceId,
      transaction_id: transactionId,
    },
  });
}

/**
 * Log student data modification
 */
export async function logStudentDataModification(
  studentId: string,
  action: "create" | "update" | "delete",
  oldValues?: Record<string, unknown>,
  newValues?: Record<string, unknown>
): Promise<void> {
  await logAuditEvent({
    action: `student_${action}`,
    entity_type: "student",
    entity_id: studentId,
    old_values: oldValues,
    new_values: newValues,
  });
}

/**
 * Log staff role change
 */
export async function logStaffRoleChange(
  staffId: string,
  oldRole: string,
  newRole: string,
  schoolId?: string
): Promise<void> {
  await logAuditEvent({
    action: "staff_role_change",
    entity_type: "staff",
    entity_id: staffId,
    old_values: { role: oldRole },
    new_values: { role: newRole },
    metadata: {
      school_id: schoolId,
    },
  });
}

/**
 * Log plan upgrade/downgrade
 */
export async function logPlanChange(
  tenantId: string,
  oldPlan: string,
  newPlan: string,
  reason?: string
): Promise<void> {
  await logAuditEvent({
    action: "plan_change",
    entity_type: "subscription",
    tenant_id: tenantId,
    old_values: { plan: oldPlan },
    new_values: { plan: newPlan },
    metadata: {
      reason,
    },
  });
}
