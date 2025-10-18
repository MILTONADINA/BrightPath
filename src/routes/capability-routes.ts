/**
 * Route-to-Capability Mapping
 * Maps public routes and capability-gated routes
 */

export const PUBLIC_ROUTES = [
  "/",
  "/auth",
  "/about",
  "/privacy",
  "/terms",
  "/security-info",
];

export const ONBOARDING_ROUTES = [
  "/onboarding",
  "/onboarding/setup",
  "/onboarding/complete",
];

/**
 * Check if a route is public (no authentication required)
 */
export function isPublicRoute(path: string): boolean {
  return PUBLIC_ROUTES.includes(path) || path.startsWith("/auth");
}

/**
 * Check if a route is an onboarding route
 */
export function isOnboardingRoute(path: string): boolean {
  return ONBOARDING_ROUTES.some(route => path.startsWith(route));
}

/**
 * Get the base route for matching (strips query params and trailing slash)
 */
export function getBaseRoute(path: string): string {
  return path.split("?")[0].replace(/\/$/, "");
}
