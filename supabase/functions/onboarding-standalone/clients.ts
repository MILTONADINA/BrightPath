type ClientOptions = {
  global: { headers: { Authorization: string } };
};

type ClientFactory<T> = (
  url: string,
  key: string,
  options?: ClientOptions,
) => T;

/**
 * Keep authentication and privileged bootstrap writes on separate clients.
 *
 * Passing the caller's Authorization header to the service-key client makes
 * PostgREST execute as that tenantless user, so RLS rejects the tenant and
 * first-role inserts and standalone onboarding always ends at HTTP 500.
 */
export function createStandaloneOnboardingClients<T>(
  factory: ClientFactory<T>,
  url: string,
  anonKey: string,
  serviceRoleKey: string,
  authorization: string,
): { authClient: T; serviceClient: T } {
  return {
    authClient: factory(url, anonKey, {
      global: { headers: { Authorization: authorization } },
    }),
    // Deliberately omit the caller JWT: this client must retain service_role for
    // the tenant/role bootstrap that a tenantless user cannot pass through RLS.
    serviceClient: factory(url, serviceRoleKey),
  };
}
