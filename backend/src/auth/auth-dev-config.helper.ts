import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { isExplicitDevelopmentOrTest } from '../common/runtime-environment';

type Env = Readonly<Record<string, string | undefined>>;

/**
 * INV-SEC-102: POST /auth/dev/assign-role self-assigns a role, so the route
 * must not exist unless a developer deliberately switches it on. It is
 * registered only when AUTH_DEV_ROLE_ROUTE_ENABLED is exactly `true` AND the
 * runtime is an explicit development/test one AND it is not release-restricted
 * (Vercel, or any NODE_ENV other than development/test). Unset, empty or any
 * other flag value, and an unset NODE_ENV, leave no route (404).
 *
 * Decided at module-definition time, never per request.
 */
export function authDevRoleRouteRegistered(env: Env): boolean {
  return (
    env.AUTH_DEV_ROLE_ROUTE_ENABLED === 'true' &&
    isExplicitDevelopmentOrTest(env.NODE_ENV ?? '') &&
    !isReleaseRestrictedRuntime(env)
  );
}
