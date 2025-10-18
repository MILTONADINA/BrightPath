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
      "/owner/settings",
      "/owner/billing",
      "/owner/transfers",
    ],
    features: [
      "organization_management",
      "tenants_schools_list",
      "principal_assignment",
      "transfer_requests",
      "org_billing_plans",
      "org_settings",
      "platform_announcements_readonly",
    ],
    actions: [
      "view_org_dashboard",
      "manage_schools",
      "assign_principals",
      "request_transfer",
      "manage_org_plans",
      "view_school_metadata",
    ],
  },
  platform_admin: {
    routes: [
      "/platform-admin",
      "/platform-admin/dashboard",
      "/platform-admin/tenants",
      "/platform-admin/subscriptions",
      "/platform-admin/transfers",
      "/platform-admin/presets",
      "/platform-admin/settings",
      "/platform-admin/feature-flags",
      "/platform-admin/support",
    ],
    features: [
      "platform_dashboard",
      "tenant_directory",
      "subscription_management",
      "transfer_approval",
      "country_presets",
      "system_settings",
      "feature_flags",
      "support_impersonate",
    ],
    actions: [
      "view_platform_metrics",
      "manage_tenants",
      "approve_transfers",
      "manage_subscriptions",
      "update_presets",
      "toggle_feature_flags",
      "impersonate_readonly",
    ],
  },
  admin: {
    routes: [
      "/dashboard",
      "/settings",
      "/user-management",
      "/roles",
      "/staff",
      "/students",
      "/academic-setup",
      "/integrations",
      "/communication/settings",
      "/data-tools",
    ],
    features: [
      "school_admin_dashboard",
      "user_role_management",
      "school_settings",
      "academic_structure",
      "enrollment_management",
      "integrations_api",
      "communication_settings",
      "data_import_export",
    ],
    actions: [
      "invite_users",
      "assign_roles",
      "create_classes",
      "import_students",
      "import_staff",
      "configure_channels",
      "manage_integrations",
      "bulk_operations",
    ],
  },
  principal: {
    routes: [
      "/dashboard",
      "/analytics",
      "/reports",
      "/approvals",
      "/grades/release",
      "/communication/broadcast",
    ],
    features: [
      "principal_dashboard",
      "school_analytics",
      "approvals_management",
      "grade_release",
      "broadcast_communications",
      "school_reports",
    ],
    actions: [
      "view_school_analytics",
      "approve_assessments",
      "release_grades",
      "send_broadcast",
      "view_reports",
    ],
  },
  exam_officer: {
    routes: [
      "/dashboard",
      "/assessments",
      "/assessments/manage",
      "/assessments/verification",
      "/exams/schedule",
      "/exams/reports",
    ],
    features: [
      "assessment_management",
      "completeness_verification",
      "exam_schedules",
      "exam_reports",
      "exam_verification",
    ],
    actions: [
      "create_assessments",
      "verify_completeness",
      "mark_exam_verified",
      "manage_exam_schedule",
      "view_exam_reports",
    ],
  },
  hod: {
    routes: [
      "/dashboard",
      "/department/courses",
      "/department/staff",
      "/department/grades",
      "/department/communication",
    ],
    features: [
      "department_dashboard",
      "department_data",
      "dept_grade_verification",
      "dept_communication",
    ],
    actions: [
      "verify_dept_grades",
      "manage_dept_data",
      "message_dept_staff",
      "message_dept_students",
    ],
  },
  finance: {
    routes: [
      "/dashboard",
      "/fees",
      "/fees/profiles",
      "/invoices",
      "/invoices/bulk",
      "/payments",
      "/payments/reconcile",
      "/reports/aging",
      "/reports/finance",
    ],
    features: [
      "finance_dashboard",
      "fee_management",
      "invoice_management",
      "payment_tracking",
      "reconciliation",
      "aging_reports",
      "finance_exports",
    ],
    actions: [
      "create_fee_profiles",
      "create_invoices",
      "bulk_invoices",
      "record_payments",
      "reconcile_payments",
      "run_aging_reports",
      "export_finance_data",
    ],
  },
  teacher: {
    routes: [
      "/dashboard",
      "/my-classes",
      "/attendance",
      "/assessments",
      "/grades",
      "/materials",
      "/calendar",
      "/communication",
    ],
    features: [
      "teacher_home",
      "my_classes",
      "attendance_marking",
      "assessment_creation",
      "grade_entry",
      "materials_upload",
      "my_timetable",
      "class_communication",
      "limited_analytics",
    ],
    actions: [
      "mark_attendance",
      "create_assessments_own",
      "enter_grades_own",
      "upload_materials",
      "message_own_students",
      "message_own_parents",
      "view_own_analytics",
    ],
  },
  parent: {
    routes: [
      "/parent-dashboard",
      "/child/grades",
      "/child/attendance",
      "/fees",
      "/fees/pay",
      "/communication",
      "/profile",
    ],
    features: [
      "parent_home",
      "view_child_grades",
      "view_child_attendance",
      "view_child_fees",
      "pay_fees",
      "parent_communication",
      "update_guardian_info",
    ],
    actions: [
      "view_own_children",
      "view_child_data",
      "pay_child_fees",
      "message_teacher",
      "message_principal",
      "update_contacts",
    ],
  },
  student: {
    routes: [
      "/dashboard",
      "/grades",
      "/attendance",
      "/calendar",
      "/courses/materials",
      "/fees",
      "/messages",
    ],
    features: [
      "student_home",
      "view_own_grades",
      "view_own_attendance",
      "view_own_timetable",
      "view_materials",
      "view_own_fees",
      "read_announcements",
    ],
    actions: [
      "view_grades",
      "view_attendance",
      "view_timetable",
      "download_materials",
      "view_fees",
      "pay_fees_if_enabled",
      "read_messages",
    ],
  },
  school_admin: {
    routes: [
      "/school-admin/institutions",
      "/school-admin/dashboard",
      "/school-admin/network",
    ],
    features: [
      "school_network_management",
      "institution_overview",
      "multi_school_management",
    ],
    actions: [
      "manage_institutions",
      "view_school_network",
      "assign_school_principals",
    ],
  },
};

export function useCapabilities() {
  const { roles, hasRole, hasAnyRole } = useAuth();
  const { hasFeature } = useEntitlements();

  const capabilities = useMemo(() => {
    const userRolesRaw = roles.map((r) => r.role);

    // Role precedence: owner and platform_admin are exclusive UIs
    const userRoles = (() => {
      if (userRolesRaw.includes("owner")) return ["owner"];
      if (userRolesRaw.includes("platform_admin")) return ["platform_admin"];
      return userRolesRaw;
    })();
    
    // Merge capabilities from selected user roles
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
