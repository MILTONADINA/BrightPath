/**
 * Capabilities Hook
 * Maps roles to allowed routes, features, and actions
 * Single source of truth for role-based UI visibility
 */

import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useEntitlements } from "./useEntitlements";

export interface Capability {
  route?: string;
  feature?: string;
  action?: string;
}

interface RoleCapabilities {
  routes: string[];
  features: string[];
  actions: string[];
}

const ROLE_CAPABILITIES: Record<string, RoleCapabilities> = {
  owner: {
    routes: [
      "/owner",
      "/owner/console",
      "/owner/dashboard",
      "/owner/institutions",
      "/owner/network",
      "/owner/onboarding",
    ],
    features: [
      "organization_management",
      "network_overview",
      "school_management",
      "principal_assignment",
      "transfer_requests",
      "billing_plans",
      "network_analytics",
    ],
    actions: ["view_network", "manage_schools", "assign_principals", "view_billing"],
  },
  platform_admin: {
    routes: [
      "/platform-admin",
      "/platform-admin/tenants",
      "/platform-admin/subscriptions",
      "/platform-admin/transfers",
    ],
    features: [
      "tenant_management",
      "subscription_management",
      "transfer_approval",
      "vendor_requests",
      "system_analytics",
    ],
    actions: ["manage_tenants", "approve_transfers", "manage_subscriptions"],
  },
  admin: {
    routes: [
      "/dashboard",
      "/settings",
      "/system-settings",
      "/user-management",
      "/roles",
      "/staff",
      "/students",
      "/academic-setup",
      "/calendar",
      "/communication",
      "/analytics",
      "/fees",
    ],
    features: [
      "user_management",
      "role_management",
      "school_settings",
      "academic_setup",
      "staff_management",
      "student_management",
      "import_export",
      "integrations",
      "communication_settings",
    ],
    actions: [
      "manage_users",
      "manage_roles",
      "manage_staff",
      "manage_students",
      "manage_academic_setup",
      "bulk_import",
      "send_bulk_comms",
    ],
  },
  principal: {
    routes: [
      "/dashboard",
      "/analytics",
      "/reports",
      "/students",
      "/staff",
      "/grades",
      "/academic-setup",
      "/communication",
      "/calendar",
    ],
    features: [
      "school_analytics",
      "grade_release",
      "approvals",
      "broadcast_comms",
      "student_view",
      "staff_view",
    ],
    actions: [
      "view_analytics",
      "release_grades",
      "approve_requests",
      "send_broadcast",
      "view_students",
      "view_staff",
    ],
  },
  exam_officer: {
    routes: [
      "/dashboard",
      "/grades",
      "/assessments",
      "/exams",
      "/analytics",
      "/students",
    ],
    features: [
      "assessment_management",
      "grade_verification",
      "exam_reports",
      "completeness_checks",
    ],
    actions: [
      "manage_assessments",
      "verify_grades",
      "view_exam_reports",
      "check_completeness",
    ],
  },
  hod: {
    routes: ["/dashboard", "/grades", "/staff", "/communication", "/analytics"],
    features: [
      "department_data",
      "dept_grade_verification",
      "dept_communication",
      "dept_analytics",
    ],
    actions: [
      "verify_dept_grades",
      "view_dept_staff",
      "send_dept_comms",
      "view_dept_analytics",
    ],
  },
  finance: {
    routes: [
      "/dashboard",
      "/fees",
      "/payments",
      "/invoices",
      "/financial-reports",
      "/students",
    ],
    features: [
      "fee_management",
      "invoice_management",
      "payment_tracking",
      "reconciliation",
      "aging_reports",
      "financial_exports",
    ],
    actions: [
      "manage_fees",
      "create_invoices",
      "record_payments",
      "view_financial_reports",
      "export_financial_data",
    ],
  },
  teacher: {
    routes: [
      "/dashboard",
      "/attendance",
      "/courses",
      "/class-management",
      "/grades",
      "/students",
      "/communication",
      "/calendar",
      "/library",
    ],
    features: [
      "attendance_marking",
      "grade_entry",
      "course_management",
      "class_materials",
      "limited_analytics",
      "student_comms",
    ],
    actions: [
      "mark_attendance",
      "enter_grades",
      "manage_courses",
      "upload_materials",
      "message_students",
      "message_parents",
    ],
  },
  parent: {
    routes: ["/parent-dashboard", "/fees", "/communication"],
    features: [
      "view_child_data",
      "view_grades",
      "view_attendance",
      "view_fees",
      "pay_fees",
      "limited_comms",
    ],
    actions: [
      "view_own_child",
      "pay_child_fees",
      "message_teacher",
      "message_principal",
    ],
  },
  student: {
    routes: ["/dashboard", "/grades", "/attendance", "/fees", "/calendar", "/library"],
    features: [
      "view_own_data",
      "view_own_grades",
      "view_own_attendance",
      "view_own_fees",
      "view_timetable",
      "view_materials",
    ],
    actions: ["view_own_grades", "view_own_attendance", "view_own_timetable"],
  },
  school_admin: {
    routes: ["/school-admin/institutions", "/dashboard"],
    features: ["school_network_management", "institution_overview"],
    actions: ["manage_institutions", "view_network"],
  },
};

export function useCapabilities() {
  const { roles, hasRole, hasAnyRole } = useAuth();
  const { hasFeature } = useEntitlements();

  const capabilities = useMemo(() => {
    const userRoles = roles.map((r) => r.role);
    
    // Merge capabilities from all user roles
    const merged: RoleCapabilities = {
      routes: [],
      features: [],
      actions: [],
    };

    userRoles.forEach((role) => {
      const roleCaps = ROLE_CAPABILITIES[role];
      if (roleCaps) {
        merged.routes.push(...roleCaps.routes);
        merged.features.push(...roleCaps.features);
        merged.actions.push(...roleCaps.actions);
      }
    });

    // Deduplicate
    return {
      routes: [...new Set(merged.routes)],
      features: [...new Set(merged.features)],
      actions: [...new Set(merged.actions)],
    };
  }, [roles]);

  const canAccessRoute = (route: string): boolean => {
    return capabilities.routes.some((r) => route.startsWith(r));
  };

  const canUseFeature = async (featureKey: string): Promise<boolean> => {
    // Check role-based feature first
    if (!capabilities.features.includes(featureKey)) {
      return false;
    }
    
    // Check plan entitlement
    return await hasFeature(featureKey);
  };

  const canPerformAction = (action: string): boolean => {
    return capabilities.actions.includes(action);
  };

  const getHomeRoute = (): string => {
    if (hasRole("owner")) return "/owner/console";
    if (hasRole("platform_admin")) return "/platform-admin";
    if (hasRole("school_admin")) return "/school-admin/institutions";
    if (hasRole("parent")) return "/parent-dashboard";
    return "/dashboard";
  };

  return {
    capabilities,
    canAccessRoute,
    canUseFeature,
    canPerformAction,
    getHomeRoute,
  };
}
