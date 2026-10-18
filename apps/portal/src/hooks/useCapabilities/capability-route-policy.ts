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
export const UNIVERSAL_AUTHENTICATED_ROUTES: readonly string[] = ['/notifications'];

/** Segment-aware route ownership: exact path or a child below an explicit root. */
export function capabilityRouteOwnsPath(root: string, path: string): boolean {
  const normalizedPath = path.replace(/\/+$/, '') || '/';
  const normalizedRoot = root.replace(/\/+$/, '') || '/';
  return normalizedPath === normalizedRoot || normalizedPath.startsWith(`${normalizedRoot}/`);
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
