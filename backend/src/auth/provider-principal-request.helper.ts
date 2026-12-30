/** Server-only limiter attribution. Kept out of headers, bodies and credentials. */
export type ProviderLimiterPrincipal =
  { readonly identifier: string } | { readonly userId: string };

// A caller-supplied HTTP header cannot manufacture this out-of-band binding.
const principals = new WeakMap<RequestInit, ProviderLimiterPrincipal>();

export function providerPrincipalRequest(
  principal: ProviderLimiterPrincipal | undefined,
  init: RequestInit,
): RequestInit {
  // No principal is recorded as none: the private transport then refuses the
  // request (INV-SEC-196); a missing identity is never coerced to an empty key.
  if (principal) principals.set(init, principal);
  return init;
}

/** The provider user as limiter principal, or none when the caller has no user id. */
export function providerUserPrincipal(
  userId: string | undefined,
): ProviderLimiterPrincipal | undefined {
  return userId ? { userId } : undefined;
}

export function providerRequestPrincipal(
  init?: RequestInit,
): ProviderLimiterPrincipal | undefined {
  return init && principals.get(init);
}
