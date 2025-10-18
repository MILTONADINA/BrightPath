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
  vendor: {
    routes: [
      '/platform-admin',
      '/platform-admin/tenants',
      '/platform-admin/feature-flags',
      '/platform-admin/network',
      '/platform-admin/plans',
      '/vendor/subscriptions',
      '/vendor/dashboard',
    ],
    features: ['manage_tenants', 'manage_subscriptions', 'manage_platform_settings', 'view_all_data', 'manage_feature_flags'],
    actions: ['create_tenant', 'edit_tenant', 'suspend_tenant', 'manage_plans', 'view_audit_logs', 'impersonate_support'],
  },
  platform_admin: {
    routes: [
      '/platform-admin',
      '/platform-admin/tenants',
      '/platform-admin/feature-flags',
      '/platform-admin/network',
      '/platform-admin/plans',
      '/vendor/subscriptions',
    ],
    features: ['manage_tenants', 'manage_subscriptions', 'manage_platform_settings', 'view_all_data', 'manage_feature_flags'],
    actions: ['create_tenant', 'edit_tenant', 'suspend_tenant', 'manage_plans', 'view_audit_logs', 'impersonate_support'],
  },
  owner: {
    routes: [
      '/owner/dashboard',
      '/owner/network',
      '/owner/institutions',
      '/owner/policies',
      '/owner/resource-library',
      '/owner/offline-packs',
      '/owner/subscription-plans',
    ],
    features: ['manage_network', 'view_organization_analytics', 'manage_schools', 'assign_principals', 'manage_org_billing'],
    actions: ['add_school', 'assign_principal', 'create_transfer_request', 'view_org_billing', 'manage_org_settings'],
  },
  admin: {
    routes: [
      '/dashboard',
      '/admin/dashboard',
      '/students',
      '/students/enrollment',
      '/staff',
      '/departments',
      '/courses',
      '/programs',
      '/classes',
      '/academic-structure',
      '/academic-setup',
      '/settings',
      '/settings/school',
      '/settings/academic',
      '/settings/users',
      '/settings/integrations',
      '/settings/communications',
      '/users',
      '/integrations',
      '/data-tools',
      '/reports',
      '/bulk-operations',
    ],
    features: ['manage_students', 'manage_staff', 'manage_structure', 'manage_settings', 'manage_users_roles', 'manage_integrations', 'bulk_import_export'],
    actions: ['create_student', 'create_staff', 'edit_structure', 'configure_settings', 'invite_users', 'assign_roles', 'configure_integrations', 'bulk_import', 'bulk_export'],
  },
  principal: {
    routes: [
      '/dashboard',
      '/approvals',
      '/grades/release',
      '/communications',
      '/communications/broadcast',
      '/reports',
      '/analytics',
      '/students',
      '/staff',
      '/departments',
      '/courses',
      '/programs',
      '/classes',
    ],
    features: ['view_all_school_data', 'approve_assessments', 'release_grades', 'send_school_broadcasts', 'view_school_analytics'],
    actions: ['approve_assessment', 'release_grades', 'send_school_announcement', 'view_attendance_trends', 'view_grade_distributions'],
  },
  exam_officer: {
    routes: [
      '/dashboard',
      '/assessments',
      '/assessments/completeness',
      '/exam-timetable',
      '/exam-reports',
      '/grades/verification',
    ],
    features: ['manage_assessments', 'verify_exams', 'view_completeness', 'manage_exam_schedule'],
    actions: ['create_assessment', 'verify_exam', 'check_completeness', 'build_exam_schedule'],
  },
  hod: {
    routes: [
      '/dashboard',
      '/department',
      '/department/staff',
      '/department/courses',
      '/department/grades',
      '/department/communications',
      '/grades/verification',
    ],
    features: ['manage_department', 'verify_department_grades', 'view_department_analytics', 'message_department'],
    actions: ['verify_department_grades', 'manage_department_staff', 'message_department_staff', 'message_department_parents'],
  },
  finance: {
    routes: [
      '/dashboard',
      '/finance',
      '/finance/fee-profiles',
      '/finance/invoices',
      '/finance/payments',
      '/finance/receipts',
      '/finance/reconciliation',
      '/finance/reports',
    ],
    features: ['manage_finance', 'create_invoices', 'record_payments', 'reconcile_payments', 'view_finance_reports'],
    actions: ['create_invoice', 'bulk_create_invoices', 'record_payment', 'generate_receipt', 'reconcile_mpesa', 'export_statements'],
  },
  teacher: {
    routes: [
      '/dashboard',
      '/my-classes',
      '/attendance',
      '/assessments',
      '/grades',
      '/materials',
      '/timetable',
      '/messages',
      '/analytics/my-classes',
    ],
    features: ['mark_attendance', 'enter_grades', 'upload_materials', 'create_assessments', 'message_own_students'],
    actions: ['take_attendance', 'submit_grades', 'upload_material', 'create_assessment', 'message_students', 'message_parents'],
  },
  parent: {
    routes: [
      '/dashboard',
      '/children',
      '/children/grades',
      '/children/attendance',
      '/children/fees',
      '/children/payments',
      '/messages',
      '/profile',
    ],
    features: ['view_children_data', 'pay_fees', 'message_teacher'],
    actions: ['view_child_grades', 'view_child_attendance', 'pay_fees', 'download_statements', 'message_teacher', 'message_principal'],
  },
  student: {
    routes: [
      '/dashboard',
      '/my-grades',
      '/my-attendance',
      '/my-timetable',
      '/my-courses',
      '/materials',
      '/my-fees',
      '/announcements',
      '/profile',
    ],
    features: ['view_own_data', 'view_materials', 'view_own_fees'],
    actions: ['view_grades', 'view_attendance', 'view_timetable', 'download_materials', 'view_fees', 'pay_fees'],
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
    // Check roles in priority order (highest to lowest)
    if (hasRole("vendor")) return "/platform-admin";
    if (hasRole("platform_admin")) return "/platform-admin";
    if (hasRole("owner")) return "/owner/dashboard";
    
    // Standalone Principal (Admin + Principal) gets admin dashboard
    if (hasRole("admin") && hasRole("principal")) return "/admin/dashboard";
    if (hasRole("admin")) return "/admin/dashboard";
    if (hasRole("principal")) return "/principal/dashboard";
    
    if (hasRole("exam_officer")) return "/exam/dashboard";
    if (hasRole("hod")) return "/hod/dashboard";
    if (hasRole("finance")) return "/finance/dashboard";
    if (hasRole("teacher")) return "/teacher/home";
    if (hasRole("parent")) return "/parent/home";
    if (hasRole("student")) return "/student/home";
    
    // Fallback to generic dashboard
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
