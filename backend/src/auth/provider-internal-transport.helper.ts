/** SEC-060: keep the public issuer, but send backend-only ceremonies over the
 * configured private gateway. No browser/request value can choose this target.
 * Cleartext is admitted only for the self-host compose service, not arbitrary hosts.
 */
export function providerInternalTransport(
  env: Record<string, string | undefined>,
  transport: typeof fetch = fetch,
): typeof fetch {
  const target = env.SUPABASE_INTERNAL_URL;
  if (!target || target === env.SUPABASE_URL) return transport;
  const publicOrigin = new URL(env.SUPABASE_URL ?? '');
  const internal = new URL(target);
  if (
    publicOrigin.protocol !== 'https:' ||
    publicOrigin.origin !== env.SUPABASE_URL ||
    internal.origin !== target ||
    internal.username ||
    internal.password ||
    (internal.protocol !== 'https:' && target !== 'http://api-gw:8000')
  )
    throw new Error('Invalid internal provider transport configuration');
  return (input, init) => {
    if (
      typeof input !== 'string' ||
      !input.startsWith(`${publicOrigin.origin}/auth/v1/`)
    )
      return Promise.reject(new Error('Invalid internal provider request'));
    const headers = new Headers(init?.headers);
    // Internal server ceremonies share a limiter key; never accept one from a client.
    headers.set('X-BP-Client-IP', '127.0.0.1');
    return transport(`${target}${input.slice(publicOrigin.origin.length)}`, {
      ...init,
      headers,
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
    });
  };
}
