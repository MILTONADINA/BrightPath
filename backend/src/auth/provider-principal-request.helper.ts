/** Server-only limiter attribution. Kept out of headers, bodies and credentials. */
export type ProviderLimiterPrincipal =
  { readonly identifier: string } | { readonly userId: string };

// A caller-supplied HTTP header cannot manufacture this out-of-band binding.
const principals = new WeakMap<RequestInit, ProviderLimiterPrincipal>();

export function providerPrincipalRequest(
  principal: ProviderLimiterPrincipal,
  init: RequestInit,
): RequestInit {
  principals.set(init, principal);
  return init;
}

export function providerRequestPrincipal(
  init?: RequestInit,
): ProviderLimiterPrincipal | undefined {
  return init && principals.get(init);
}
