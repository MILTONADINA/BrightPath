/**
 * Unified Feature Access Control Hook
 * Combines role-based and plan-based access control
 */

import { useAuth } from "@/contexts/AuthContext";
import { useEntitlements } from "./useEntitlements";

// Local type definition for app roles
type AppRole = 'super_admin' | 'school_admin' | 'admin' | 'hod' | 'teacher' | 'staff' | 'student' | 'parent' | 'guardian' | 'bursar' | 'nurse' | 'counselor' | 'principal' | 'org_owner' | 'org_admin' | 'reader';

export interface FeatureAccessCheck {
  allowed: boolean;
  reason?: string;
  requiresUpgrade?: boolean;
  missingRole?: AppRole;
}

export function useFeatureAccess() {
  const { hasRole } = useAuth();
  const entitlementsData = useEntitlements();
  const entitlements = entitlementsData.entitlements;
  const isLoading = entitlementsData.isLoading;

  /**
   * Check if user has access to a feature
   * Considers both role requirements and plan entitlements
   */
  const checkAccess = (
    featureKey: string,
    requiredRoles?: AppRole[]
  ): FeatureAccessCheck => {
    // Role check first
    if (requiredRoles && requiredRoles.length > 0) {
      const hasRequiredRole = requiredRoles.some(role => hasRole(role));
      if (!hasRequiredRole) {
        return {
          allowed: false,
          reason: `Requires one of: ${requiredRoles.join(", ")}`,
          missingRole: requiredRoles[0]
        };
      }
    }

    // Plan entitlement check
    if (isLoading) {
      return { allowed: true }; // Allow while loading to prevent UI flicker
    }

    const entitlement = entitlements?.find(e => e.feature_key === featureKey);
    
    if (!entitlement) {
      // Feature not in entitlements means it's not available on current plan
      return {
        allowed: false,
        reason: "Feature not available on your current plan",
        requiresUpgrade: true
      };
    }

    if (!entitlement.is_enabled) {
      return {
        allowed: false,
        reason: "Feature is disabled on your plan",
        requiresUpgrade: true
      };
    }

    return { allowed: true };
  };

  /**
   * Check multiple features at once
   */
  const checkMultiple = (
    checks: Array<{ featureKey: string; requiredRoles?: AppRole[] }>
  ): boolean => {
    return checks.every(check => 
      checkAccess(check.featureKey, check.requiredRoles).allowed
    );
  };

  /**
   * Get entitlement limit for a feature
   */
  const getLimit = (featureKey: string): number | null => {
    const entitlement = entitlements?.find(e => e.feature_key === featureKey);
    return entitlement?.limit_value ?? null;
  };

  /**
   * Check if feature is unlimited
   */
  const isUnlimited = (featureKey: string): boolean => {
    const limit = getLimit(featureKey);
    return limit === null || limit === 0;
  };

  return {
    checkAccess,
    checkMultiple,
    getLimit,
    isUnlimited,
    isLoading
  };
}

// Feature keys matching plan_features table
export const FEATURE_KEYS = {
  // Core Features
  STUDENT_MANAGEMENT: "student_management",
  STAFF_MANAGEMENT: "staff_management",
  ATTENDANCE_TRACKING: "attendance_tracking",
  GRADE_MANAGEMENT: "grade_management",
  TIMETABLE_MANAGEMENT: "timetable_management",
  
  // Communication
  SMS_NOTIFICATIONS: "sms_notifications",
  EMAIL_NOTIFICATIONS: "email_notifications",
  WHATSAPP_NOTIFICATIONS: "whatsapp_notifications",
  PARENT_PORTAL: "parent_portal",
  
  // Financial
  FEE_MANAGEMENT: "fee_management",
  PAYMENT_TRACKING: "payment_tracking",
  INVOICE_GENERATION: "invoice_generation",
  FINANCIAL_REPORTS: "financial_reports",
  
  // Advanced
  MULTI_CAMPUS: "multi_campus",
  API_ACCESS: "api_access",
  CUSTOM_REPORTS: "custom_reports",
  BULK_OPERATIONS: "bulk_operations",
  AUDIT_LOGS: "audit_logs",
  ROLE_MANAGEMENT: "role_management",
  
  // Limits
  MAX_STUDENTS: "max_students",
  MAX_STAFF: "max_staff",
  MAX_CLASSES: "max_classes",
  STORAGE_GB: "storage_gb",
} as const;
