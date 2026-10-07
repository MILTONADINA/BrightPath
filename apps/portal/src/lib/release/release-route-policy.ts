/**
 * INV-AUTHZ-034 — which portal routes a release profile admits.
 *
 * A protected route is admitted only when it is owned by a declared module and
 * EVERY operation that module declares is present in the discovery response.
 * Everything else is denied: an undeclared route, a module with no declared
 * operations, a missing operation, and every state in which discovery has not
 * produced an operation list. The only exemption is the explicit, operation-free
 * shell list. The result is a UX projection (`UX_HINT_ONLY`); the server still
 * decides every call.
 */
import {
  RELEASE_MODULES,
  RELEASE_SHELL_ROUTES,
  type ReleaseModule,
} from './release-modules';

export type { ReleaseModule } from './release-modules';

export type ReleaseRouteVerdict =
  | { readonly admitted: true; readonly via: 'SHELL' | 'MODULE' }
  | {
      readonly admitted: false;
      readonly reason:
        | 'UNDECLARED'
        | 'NO_OPERATIONS_DECLARED'
        | 'MISSING_OPERATION';
    };

/** Strip query and fragment, collapse repeated slashes, drop a trailing slash. */
export function normalizeReleaseRoute(path: string): string {
  const bare = path.split(/[?#]/, 1)[0].replace(/\/{2,}/g, '/');
  const withRoot = bare.startsWith('/') ? bare : `/${bare}`;
  return withRoot.length > 1 ? withRoot.replace(/\/+$/, '') : withRoot;
}

/** Segment-aware ownership: the exact route, or a child below it. */
export function releaseRouteOwns(root: string, path: string): boolean {
  return path === root || path.startsWith(`${root}/`);
}

function longestOwner(
  path: string,
  modules: readonly ReleaseModule[],
): ReleaseModule | null {
  let best: ReleaseModule | null = null;
  let bestLength = -1;
  for (const module of modules) {
    for (const route of module.routes) {
      if (route.length > bestLength && releaseRouteOwns(route, path)) {
        best = module;
        bestLength = route.length;
      }
    }
  }
  return best;
}

export function isReleaseShellRoute(
  path: string,
  shellRoutes: readonly string[] = RELEASE_SHELL_ROUTES,
): boolean {
  const normalized = normalizeReleaseRoute(path);
  return shellRoutes.some((root) => releaseRouteOwns(root, normalized));
}

export function evaluateReleaseRoute(
  path: string,
  enabledOperations: ReadonlySet<string>,
  modules: readonly ReleaseModule[] = RELEASE_MODULES,
  shellRoutes: readonly string[] = RELEASE_SHELL_ROUTES,
): ReleaseRouteVerdict {
  const normalized = normalizeReleaseRoute(path);
  if (isReleaseShellRoute(normalized, shellRoutes)) {
    return { admitted: true, via: 'SHELL' };
  }
  const owner = longestOwner(normalized, modules);
  if (!owner) return { admitted: false, reason: 'UNDECLARED' };
  if (owner.operations.length === 0) {
    return { admitted: false, reason: 'NO_OPERATIONS_DECLARED' };
  }
  return owner.operations.every((operation) => enabledOperations.has(operation))
    ? { admitted: true, via: 'MODULE' }
    : { admitted: false, reason: 'MISSING_OPERATION' };
}
