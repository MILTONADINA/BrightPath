import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { isExplicitDevelopmentOrTest } from '../common/runtime-environment';

type Env = Readonly<Record<string, string | undefined>>;

/**
 * INV-SEC-103: DELETE /admin/test-data/cleanup hard-deletes grades, attendance
 * and invoices, so the route must not exist unless a developer deliberately
 * switches it on. It is registered only when ADMIN_TEST_DATA_CLEANUP_ENABLED is
 * exactly `true` AND the runtime is an explicit development/test one AND it is
 * not release-restricted (Vercel, or any NODE_ENV other than development/test).
 * Unset, empty or any other flag value, and an unset NODE_ENV, leave no route
 * (404). The OpenAPI export does not register it either.
 *
 * Decided at module-definition time, never per request.
 */
export function adminTestDataRouteRegistered(env: Env): boolean {
  return (
    env.ADMIN_TEST_DATA_CLEANUP_ENABLED === 'true' &&
    isExplicitDevelopmentOrTest(env.NODE_ENV ?? '') &&
    !isReleaseRestrictedRuntime(env)
  );
}
