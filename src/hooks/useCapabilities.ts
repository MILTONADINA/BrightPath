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
  platform_admin: {
    routes: [
      '/platform-admin',
      '/platform-admin/dashboard',
      '/platform-admin/tenants',
      '/platform-admin/subscriptions',
      '/platform-admin/transfers',
      '/platform-admin/presets',
      '/platform-admin/feature-flags',
      '/platform-admin/deployments',
      '/platform-admin/audit-logs',
      '/platform-admin/rate-limits',
      '/platform-admin/maintenance',
      '/platform-admin/announcements',
    ],
    features: ['manage_tenants', 'manage_subscriptions', 'manage_platform_settings', 'view_all_data', 'manage_feature_flags'],
    actions: ['create_tenant', 'edit_tenant', 'suspend_tenant', 'manage_plans', 'view_audit_logs', 'impersonate_support'],
  },
  // Vendor role: Financial/subscription metrics ONLY, no school data access
  vendor: {
    routes: [
      '/vendor',
      '/vendor/dashboard',
      '/platform-admin/subscriptions',
      '/platform-admin/transfers',
    ],
    features: ['view_subscription_metrics', 'view_financial_reports'],
    actions: ['view_subscriptions', 'view_transfers', 'export_financial_data'],
  },
  school_owner: {
    routes: [
      '/owner',
      '/owner/dashboard',
      '/owner/console',
      '/owner/schools',
      '/owner/assign-principals',
      '/owner/transfer-requests',
      '/owner/billing',
      '/owner/settings',
    ],
    features: ['manage_network', 'view_organization_analytics', 'manage_schools', 'assign_principals', 'manage_org_billing'],
    actions: ['add_school', 'assign_principal', 'create_transfer_request', 'view_org_billing', 'manage_org_settings'],
  },
  admin: {
    routes: [
      '/dashboard',
      '/admin/dashboard',
      '/admin/users-roles',
      '/admin/school-settings',
      '/admin/academic-structure',
      '/admin/enrollment',
      '/admin/integrations',
      '/admin/communications-policies',
      '/admin/data-tools',
      '/admin/security',
      // Additional admin routes (previously missing)
      '/admin/transport',
      '/admin/activities',
      '/admin/exams',
      '/admin/disciplinary',
      '/admin/boarding',
      '/admin/assets',
      '/admin/inventory',
      '/admin/courses',
      '/admin/subjects',
      '/admin/impersonation-audit',
      // Finance routes (admin can access all finance)
      '/finance',
      '/finance/dashboard',
      '/finance/fee-profiles',
      '/finance/invoices',
      '/finance/payments',
      '/finance/payments-receipts',
      '/finance/reconciliation',
      '/finance/reports',
      '/finance/reminders',
      '/finance/analytics',
      // Other admin-accessible routes
      '/library',
      '/students',
      '/staff',
      '/departments',
      '/settings',
      '/data-tools',
      '/reports',
      '/analytics',
      '/analytics/advanced',
      '/monitoring',
      '/households',
      '/communication',
      '/calendar',
      '/grades',
      '/exam',
      '/onboarding',
      '/setup-required',
      // Scheduling routes
      '/scheduling',
      '/scheduling/create',
      '/scheduling/advanced',
      // Alumni routes
      '/alumni',
      '/alumni/dashboard',
      // Nurse routes (admin fallback access)
      '/nurse',
      '/nurse/dashboard',
      '/nurse/visits',
      '/nurse/records',
      '/nurse/medical-records',
      '/nurse/clinic-visits',
      // Counselor routes (admin fallback access)
      '/counselor',
      '/counselor/dashboard',
      '/counselor/sessions',
      '/counselor/welfare',
      // HOD routes (admin fallback access)
      '/hod',
      '/hod/dashboard',
      '/hod/department-courses',
      '/hod/department-grades',
      '/hod/department-communications',
      '/hod/delegations',
      '/hod/department-staff',
      // Exam routes (admin fallback access)
      '/exam/dashboard',
      '/exam/assessments-manager',
      '/exam/completeness',
      '/exam/timetable',
      '/exam/reports',
      '/exam/publish',
      '/exams/invigilation',
      // Misc routes (from misc-routes.spec.ts)
      '/houses',
      '/clinic',
      '/messaging',
      '/messaging/conversations',
      '/org',
      '/org/dashboard',
      '/help',
      '/terms',
      '/platform',
      '/platform/plans',
    ],
    features: ['manage_students', 'manage_staff', 'manage_structure', 'manage_settings', 'manage_users_roles', 'manage_integrations', 'bulk_import_export', 'manage_finance', 'view_all_data'],
    actions: ['create_student', 'create_staff', 'edit_structure', 'configure_settings', 'invite_users', 'assign_roles', 'configure_integrations', 'bulk_import', 'bulk_export', 'create_invoice', 'record_payment'],
  },
  school_admin: {
    routes: [
      '/dashboard',
      '/admin/dashboard',
      '/admin/users-roles',
      '/admin/school-settings',
      '/admin/academic-structure',
      '/admin/enrollment',
      '/admin/integrations',
      '/admin/communications-policies',
      '/admin/data-tools',
      '/admin/security',
      // Additional admin routes
      '/admin/transport',
      '/admin/activities',
      '/admin/exams',
      '/admin/disciplinary',
      '/admin/boarding',
      '/admin/assets',
      '/admin/inventory',
      '/admin/courses',
      '/admin/subjects',
      '/admin/impersonation-audit',
      // Finance routes
      '/finance',
      '/finance/dashboard',
      '/finance/fee-profiles',
      '/finance/invoices',
      '/finance/payments',
      '/finance/payments-receipts',
      '/finance/reconciliation',
      '/finance/reports',
      // Other routes
      '/library',
      '/students',
      '/staff',
      '/departments',
      '/settings',
      '/data-tools',
      '/reports',
      '/analytics',
      '/analytics/advanced',
      '/monitoring',
      '/households',
      '/communication',
      '/calendar',
      '/grades',
      '/exam',
      '/onboarding',
      '/setup-required',
      // Scheduling routes
      '/scheduling',
      '/scheduling/create',
      '/scheduling/advanced',
      // Alumni routes
      '/alumni',
      '/alumni/dashboard',
      // Nurse routes (admin fallback access)
      '/nurse',
      '/nurse/dashboard',
      '/nurse/visits',
      '/nurse/records',
      '/nurse/medical-records',
      '/nurse/clinic-visits',
      // Counselor routes (admin fallback access)
      '/counselor',
      '/counselor/dashboard',
      '/counselor/sessions',
      '/counselor/welfare',
      // HOD routes (admin fallback access)
      '/hod',
      '/hod/dashboard',
      '/hod/department-courses',
      '/hod/department-grades',
      '/hod/department-communications',
      '/hod/delegations',
      '/hod/department-staff',
      // Exam routes (admin fallback access)
      '/exam/dashboard',
      '/exam/assessments-manager',
      '/exam/completeness',
      '/exam/timetable',
      '/exam/reports',
      '/exam/publish',
      '/exams/invigilation',
      // Misc routes (from misc-routes.spec.ts)
      '/houses',
      '/clinic',
      '/messaging',
      '/messaging/conversations',
      '/org',
      '/org/dashboard',
      '/help',
      '/terms',
      '/platform',
      '/platform/plans',
    ],
    features: ['manage_students', 'manage_staff', 'manage_structure', 'manage_settings', 'manage_users_roles', 'manage_integrations', 'bulk_import_export', 'manage_finance'],
    actions: ['create_student', 'create_staff', 'edit_structure', 'configure_settings', 'invite_users', 'assign_roles', 'configure_integrations', 'bulk_import', 'bulk_export', 'create_invoice', 'record_payment'],
  },
  principal: {
    routes: [
      '/dashboard',
      '/principal/dashboard',
      '/principal/approvals',
      '/principal/grade-release',
      '/principal/broadcast',
      '/principal/reports',
      '/principal/hod-audit',
      '/principal/courses',
      '/reports',
      '/analytics',
    ],
    features: ['view_all_school_data', 'approve_assessments', 'release_grades', 'send_school_broadcasts', 'view_school_analytics'],
    actions: ['approve_assessment', 'release_grades', 'send_school_announcement', 'view_attendance_trends', 'view_grade_distributions'],
  },
  exam_officer: {
    routes: [
      '/dashboard',
      '/exam/dashboard',
      '/exam/assessments-manager',
      '/exam/completeness',
      '/exam/timetable',
      '/exam/reports',
    ],
    features: ['manage_assessments', 'verify_exams', 'view_completeness', 'manage_exam_schedule'],
    actions: ['create_assessment', 'verify_exam', 'check_completeness', 'build_exam_schedule'],
  },
  hod: {
    routes: [
      '/dashboard',
      '/hod/dashboard',
      '/hod/department-courses',
      '/hod/department-grades',
      '/hod/department-communications',
      '/hod/delegations',
      '/hod/department-staff',
    ],
    features: ['manage_department', 'verify_department_grades', 'view_department_analytics', 'message_department'],
    actions: ['verify_department_grades', 'manage_department_staff', 'message_department_staff', 'message_department_parents'],
  },
  nurse: {
    routes: [
      '/nurse/dashboard',
      '/nurse/records',
      '/nurse/visits',
      '/nurse/medical-records',
      '/nurse/clinic-visits',
    ],
    features: ['manage_medical_records', 'view_all_students'],
    actions: ['create_medical_record', 'update_medical_record', 'delete_medical_record', 'view_medical_records'],
  },
  counselor: {
    routes: [
      '/counselor/dashboard',
      '/counselor/sessions',
      '/counselor/welfare',
    ],
    features: ['manage_counseling', 'view_all_students', 'manage_welfare'],
    actions: ['create_session', 'update_session', 'create_welfare_record', 'update_welfare_record'],
  },
  finance: {
    routes: [
      '/dashboard',
      '/finance/dashboard',
      '/finance/fee-profiles',
      '/finance/invoices',
      '/finance/payments-receipts',
      '/finance/reconciliation',
      '/finance/reports',
    ],
    features: ['manage_finance', 'create_invoices', 'record_payments', 'reconcile_payments', 'view_finance_reports'],
    actions: ['create_invoice', 'bulk_create_invoices', 'record_payment', 'generate_receipt', 'reconcile_mpesa', 'export_statements'],
  },
  teacher: {
    routes: [
      '/dashboard',
      '/teacher/home',
      '/teacher/my-classes',
      '/teacher/attendance',
      '/teacher/assessments',
      '/teacher/grade-entry',
      '/teacher/materials',
      '/teacher/courses',
      '/teacher/timetable',
      '/teacher/messages',
      '/teacher/analytics',
    ],
    features: ['mark_attendance', 'enter_grades', 'upload_materials', 'create_assessments', 'message_own_students'],
    actions: ['take_attendance', 'submit_grades', 'upload_material', 'create_assessment', 'message_students', 'message_parents'],
  },
  parent: {
    routes: [
      '/dashboard',
      '/parent/home',
      '/parent/child-grades',
      '/parent/child-attendance',
      '/parent/child-fees',
      '/parent/child-assignments',
      '/parent/consent',
      '/parent/messages',
      '/parent/profile',
    ],
    features: ['view_children_data', 'pay_fees', 'message_teacher'],
    actions: ['view_child_grades', 'view_child_attendance', 'pay_fees', 'download_statements', 'message_teacher', 'message_principal'],
  },
  student: {
    routes: [
      '/dashboard',
      '/student/home',
      '/student/grades',
      '/student/attendance',
      '/student/timetable',
      '/student/materials',
      '/student/fees',
      '/student/announcements',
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
      if (userRolesRaw.includes("school_owner")) return ["school_owner"];
      if (userRolesRaw.includes("platform_admin")) return ["platform_admin"];
      if (userRolesRaw.includes("owner")) return ["school_owner"]; // Legacy fallback
      
      // Roles are already normalized in AuthContext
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
    if (hasRole("platform_admin")) return "/platform-admin";
    if (hasRole("vendor")) return "/platform-admin/subscriptions"; // Vendor sees subscriptions only
    if (hasRole("school_owner") || hasRole("owner")) return "/owner/dashboard";

    // Standalone Principal (Admin + Principal) gets admin dashboard
    if (hasRole("admin") && hasRole("principal")) return "/admin/dashboard";
    if (hasRole("admin") || hasRole("school_admin")) return "/admin/dashboard";
    if (hasRole("principal")) return "/principal/dashboard";

    if (hasRole("exam_officer")) return "/exam/dashboard";
    if (hasRole("hod")) return "/hod/dashboard";
    if (hasRole("nurse")) return "/nurse/dashboard";
    if (hasRole("counselor")) return "/counselor/dashboard";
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
