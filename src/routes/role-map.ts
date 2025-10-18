/**
 * Route-level RBAC mapping
 * Maps routes to required roles for access control
 */

export const routeRoles: Record<string, string | undefined> = {
  // Owner-only routes
  "/owner": "owner",
  "/owner/console": "owner",
  "/owner/dashboard": "owner",
  "/owner/institutions": "owner",
  "/owner/network": "owner",
  "/owner/onboarding": "owner",
  
  // Admin routes
  "/settings": "admin",
  "/system-settings": "admin",
  "/user-management": "admin",
  "/roles": "admin",
  
  // Finance routes
  "/fees": "finance",
  "/payments": "finance",
  "/invoices": "finance",
  "/financial-reports": "finance",
  
  // Principal routes
  "/analytics": "principal",
  "/reports": "principal",
  
  // Exam officer routes
  "/grades": "exam_officer",
  "/assessments": "exam_officer",
  "/exams": "exam_officer",
  
  // Teacher routes (or higher)
  "/attendance": "teacher",
  "/courses": "teacher",
  "/class-management": "teacher",
  "/students": "teacher",
  "/staff": "admin",
  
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
 * Get required role for a given route
 */
export function getRequiredRole(path: string): string | undefined {
  return routeRoles[path];
}

/**
 * Check if a route requires authentication
 */
export function requiresAuth(path: string): boolean {
  const publicRoutes = ["/", "/about", "/privacy", "/terms", "/security-info", "/auth"];
  return !publicRoutes.includes(path);
}
