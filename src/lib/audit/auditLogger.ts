/**
 * Audit Logger
 * Centralized utility for logging business operations to audit_logs table
 */

import { supabase } from "@/integrations/supabase/client";
import { prodConsole } from "@/lib/production-logger";

export interface AuditLogEntry {
  action: string;
  entity_type: string;
  entity_id?: string | null;
  old_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  user_id?: string | null;
  tenant_id?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
}

/**
 * Log an audit event
 * Automatically captures user context, tenant, and browser info
 */
export async function logAuditEvent(entry: AuditLogEntry): Promise<void> {
  try {
    // Get current user context if not provided
    const authResult = await supabase.auth.getUser();
    const user = authResult?.data?.user;
    const userId = entry.user_id || user?.id;

    // Get tenant ID from profile if not provided
    let tenantId = entry.tenant_id;
    if (userId && !tenantId) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", userId)
        .maybeSingle();

      tenantId = profile?.tenant_id;
    }

    // Get client info
    const ipAddress = entry.ip_address || null;
    const userAgent = entry.user_agent || (typeof window !== 'undefined' ? navigator.userAgent : null);

    // Prepare metadata
    const metadata = {
      ...entry.metadata,
      timestamp: new Date().toISOString(),
      ...(typeof window !== 'undefined' && {
        url: window.location.href,
      }),
    };

    // Insert audit log
    const { error } = await supabase
      .from("audit_logs")
      .insert({
        tenant_id: tenantId,
        user_id: userId,
        action: entry.action,
        entity_type: entry.entity_type,
        entity_id: entry.entity_id,
        old_values: entry.old_values,
        new_values: entry.new_values,
        metadata,
        ip_address: ipAddress,
        user_agent: userAgent,
      });

    if (error) {
      // Log error but don't throw - audit logging should not break the app
      prodConsole.error("Failed to log audit event:", error);
    }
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
  classSectionId?: string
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
      class_section_id: classSectionId,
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
  invoiceId: string,
  amount: number,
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

