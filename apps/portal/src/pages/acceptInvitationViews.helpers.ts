/**
 * Helpers for AcceptInvitation views.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

/**
 * Resolve post-accept redirect path based on the invitation role.
 */
export function resolveRedirectForRole(role: string | undefined): string {
  const normalized = role?.toLowerCase();
  if (normalized === "admin" || normalized === "school_admin" || normalized === "owner") {
    return "/admin/dashboard";
  }
  if (normalized === "teacher") return "/teacher/home";
  if (normalized === "student") return "/student/home";
  if (normalized === "parent") return "/parent/home";
  return "/dashboard";
}
