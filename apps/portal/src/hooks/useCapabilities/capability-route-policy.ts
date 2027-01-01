import type { RoleCapabilities } from './types';
import { ADMIN_ROLES } from './roles-admin';
import { ACADEMIC_ROLES } from './roles-academic';
import { TERTIARY_ROLES } from './roles-tertiary';
import { SUPPORT_ROLES } from './roles-support';
import { EXTENDED_ROLES } from './roles-extended';

/** The exact role capability data consumed by RBACRoute. */
export const ROLE_CAPABILITIES: Readonly<Record<string, RoleCapabilities>> = {
  ...ADMIN_ROLES,
  ...ACADEMIC_ROLES,
  ...TERTIARY_ROLES,
  ...SUPPORT_ROLES,
  ...EXTENDED_ROLES,
};

/**
 * Routes every authenticated role may open (presentation-layer allowlist; the
 * backend still authorizes each call). Not a per-role capability entry.
 */
export const UNIVERSAL_AUTHENTICATED_ROUTES: readonly string[] = [
  '/notifications',
  // J203, BM-242: grant-only readers have no role label. Server checks both grants.
  // merge-receipts/verifier-j203-a0f5c956d8.json; supervisor ruling 2026-12-23, owner confirms before main
  '/retained-reports',
  // J203, BM-345: the rule lane runs on the stored grant alone, with no role.
  '/retention-rules',
];

/**
 * Segment-aware route ownership. A plain root owns its exact path and every
 * child. A root with `:param` segments (a page about one record) owns exactly
 * that page: each `:param` matches one non-empty segment, every other segment
 * must be equal, and no child or sibling page is admitted. ProtectedRoute
 * checks the concrete URL and RBACRoute the route pattern; both must match.
 */
export function capabilityRouteOwnsPath(root: string, path: string): boolean {
  const normalizedPath = path.replace(/\/+$/, '') || '/';
  const normalizedRoot = root.replace(/\/+$/, '') || '/';
  const want = normalizedRoot.split('/');
  if (!want.some((segment) => segment.startsWith(':'))) {
    return normalizedPath === normalizedRoot || normalizedPath.startsWith(`${normalizedRoot}/`);
  }
  const got = normalizedPath.split('/');
  return (
    want.length === got.length &&
    want.every((segment, i) => (segment.startsWith(':') ? got[i] !== '' : segment === got[i]))
  );
}

export function capabilityOwnersForRoute(path: string): string[] {
  return Object.entries(ROLE_CAPABILITIES)
    .filter(([, capability]) =>
      capability.routes.some((root) => capabilityRouteOwnsPath(root, path))
    )
    .map(([role]) => role);
}

export function isUniversalAuthenticatedRoute(path: string): boolean {
  return UNIVERSAL_AUTHENTICATED_ROUTES.some((root) => capabilityRouteOwnsPath(root, path));
}
