/**
 * Route-level RBAC mapping
 *
 * NOTE: This file is primarily for TESTING purposes.
 * Actual route protection is handled by:
 * - ProtectedRoute component (authentication & onboarding)
 * - RBACRoute component (role-based access control)
 * - useCapabilities hook (capability-based access)
 *
 * This mapping is kept for:
 * - Test utilities
 * - Documentation
 * - Backward compatibility
 *
 * DO NOT use this for actual route protection in components.
 * Use useCapabilities().canAccessRoute() instead.
 */

export const routeRoles: Record<string, string | string[] | undefined> = {
  // Platform Admin routes (full access)
  "/platform-admin": "platform_admin",
  "/platform-admin/dashboard": "platform_admin",
  "/platform-admin/tenants": "platform_admin",
  "/platform-admin/presets": "platform_admin",
  "/platform-admin/feature-flags": "platform_admin",
  "/platform-admin/deployments": "platform_admin",
  "/platform-admin/audit-logs": "platform_admin",
  
  // Routes accessible by both platform_admin and vendor (financial/subscription routes)
  "/platform-admin/subscriptions": ["platform_admin", "vendor"],
  "/platform-admin/transfers": ["platform_admin", "vendor"],

  // Owner routes
  "/owner": "owner",
  "/owner/dashboard": "owner",
  "/owner/schools": "owner",
  "/owner/assign-principals": "owner",
  "/owner/transfer-requests": "owner",
  "/owner/billing": "owner",
  "/owner/settings": "owner",

  // Admin routes
  "/admin/dashboard": "admin",
  "/admin/users-roles": "admin",
  "/admin/school-settings": "admin",
  "/admin/academic-structure": "admin",
  "/admin/subjects": "admin",
  "/admin/enrollment": "admin",
  "/admin/transport": "admin",
  "/admin/disciplinary": "admin",
  "/admin/activities": "admin",
  "/admin/boarding": "admin",
  "/admin/exams": "admin",
  "/admin/assets": "admin",
  "/admin/integrations": "admin",
  "/admin/communications-policies": "admin",
  "/admin/data-tools": "admin",
  "/admin/impersonation-audit": "admin",
  "/settings": "admin",
  "/students": "admin",
  "/staff": "admin",
  "/departments": "admin",

  // Principal routes
  "/principal/dashboard": "principal",
  "/principal/approvals": "principal",
  "/principal/grade-release": "principal",
  "/principal/broadcast": "principal",
  "/principal/reports": "principal",
  "/principal/hod-audit": "principal",
  "/analytics": "principal",
  "/reports": "principal",

  // Exam Officer routes
  "/exam/dashboard": "exam_officer",
  "/exam/assessments-manager": "exam_officer",
  "/exam/completeness": "exam_officer",
  "/exam/timetable": "exam_officer",
  "/exam/reports": "exam_officer",

  // HOD routes
  "/hod/dashboard": "hod",
  "/hod/department-courses": "hod",
  "/hod/department-grades": "hod",
  "/hod/department-communications": "hod",
  "/hod/department-staff": "hod",
  "/hod/delegations": "hod",

  // Finance routes
  "/finance/dashboard": "finance",
  "/finance/fee-profiles": "finance",
  "/finance/invoices": "finance",
  "/finance/payments-receipts": "finance",
  "/finance/reconciliation": "finance",
  "/finance/reports": "finance",

  // Teacher routes
  "/teacher/home": "teacher",
  "/teacher/my-classes": "teacher",
  "/teacher/attendance": "teacher",
  "/teacher/assessments": "teacher",
  "/teacher/grade-entry": "teacher",
  "/teacher/materials": "teacher",
  "/teacher/timetable": "teacher",
  "/teacher/messages": "teacher",
  "/teacher/analytics": "teacher",

  // Parent routes
  "/parent/home": "parent",
  "/parent/child-grades": "parent",
  "/parent/child-attendance": "parent",
  "/parent/child-fees": "parent",
  "/parent/messages": "parent",
  "/parent/profile": "parent",

  // Student routes
  "/student/home": "student",
  "/student/grades": "student",
  "/student/attendance": "student",
  "/student/timetable": "student",
  "/student/materials": "student",
  "/student/fees": "student",
  "/student/announcements": "student",

  // Public routes (no role required)
  "/": undefined,
  "/about": undefined,
  "/privacy": undefined,
  "/terms": undefined,
  "/security-info": undefined,
  "/auth": undefined,
  "/dashboard": undefined,
};

/**
 * Get required role(s) for a given route
 *
 * @deprecated Use useCapabilities().canAccessRoute() instead
 * This function is kept for testing and backward compatibility only
 */
export function getRequiredRole(path: string): string | string[] | undefined {
  return routeRoles[path];
}

/**
 * Check if a user with given roles can access a route
 * 
 * @deprecated Use useCapabilities().canAccessRoute() instead
 * This function is kept for testing purposes only
 */
export function canAccessRouteWithRoles(path: string, userRoles: string[]): boolean {
  const required = routeRoles[path];
  if (required === undefined) return true; // Public route
  if (Array.isArray(required)) {
    return userRoles.some(role => required.includes(role));
  }
  return userRoles.includes(required);
}

/**
 * Check if a route requires authentication
 *
 * @deprecated Use ProtectedRoute component instead
 * This function is kept for testing and backward compatibility only
 */
export function requiresAuth(path: string): boolean {
  const publicRoutes = ["/", "/about", "/privacy", "/terms", "/security-info", "/auth"];
  return !publicRoutes.includes(path);
}
