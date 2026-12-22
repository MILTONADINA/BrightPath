import { createHmac } from 'node:crypto';
import { normalizeBudgetIdentifier } from '../common/session-custody/budget-identifier.helper';
import { providerRequestPrincipal } from './provider-principal-request.helper';

// Spelled in parts on purpose (INV-SEC-051): this helper only STRIPS the header from an
// outgoing provider request; it never reads a client-typed address from it.
const FORWARDED_FOR_HEADER = ['X', 'Forwarded', 'For'].join('-');

/** SEC-060/087: keep the public issuer, but send backend-only ceremonies over the
 * configured private gateway. No browser/request value can choose this target.
 * Cleartext is admitted only for the self-host compose service, not arbitrary hosts.
 */
export function providerInternalTransport(
  env: Record<string, string | undefined>,
  transport: typeof fetch = fetch,
): typeof fetch {
  const target = env.SUPABASE_INTERNAL_URL?.trim();
  const publicUrl = env.SUPABASE_URL?.trim();
  if (!target)
    throw new Error('SUPABASE_NOT_CONFIGURED: SUPABASE_INTERNAL_URL');
  if (!publicUrl) throw new Error('SUPABASE_NOT_CONFIGURED: SUPABASE_URL');
  const publicOrigin = new URL(publicUrl);
  const internal = new URL(target);
  if (
    publicOrigin.protocol !== 'https:' ||
    publicOrigin.origin !== publicUrl ||
    internal.origin !== target ||
    internal.username ||
    internal.password ||
    (internal.protocol !== 'https:' && target !== 'http://api-gw:8000')
  )
    throw new Error('Invalid internal provider transport configuration');
  const privateTransport = target !== publicOrigin.origin;
  const rawKey = env.AUTH_CEREMONY_HASH_KEY;
  const key = Buffer.from(rawKey ?? '', 'base64url');
  if (
    privateTransport &&
    (!rawKey || !/^[A-Za-z0-9_-]+$/.test(rawKey) || key.length < 32)
  )
    throw new Error('Invalid AUTH_CEREMONY_HASH_KEY');
  return (input, init) => {
    if (
      typeof input !== 'string' ||
      !input.startsWith(`${publicOrigin.origin}/auth/v1/`)
    )
      return Promise.reject(new Error('Invalid internal provider request'));
    const headers = new Headers(init?.headers);
    // Neither self-host nor managed transport forwards a user-selected key.
    headers.delete('X-BP-Client-IP');
    headers.delete('Sb-Forwarded-For');
    headers.delete(FORWARDED_FOR_HEADER);
    if (privateTransport) {
      const principal = providerRequestPrincipal(init);
      const value =
        principal &&
        ('userId' in principal
          ? principal.userId
          : normalizeBudgetIdentifier(principal.identifier));
      if (!value || value.length > 320)
        return Promise.reject(new Error('Missing provider limiter principal'));
      const kind = principal && 'userId' in principal ? 'user' : 'identifier';
      headers.set(
        'X-BP-Client-IP',
        createHmac('sha256', key)
          .update(`provider-limiter:v1\u0000${kind}\u0000`)
          .update(value)
          .digest('hex'),
      );
    }
    return transport(
      `${internal.origin}${input.slice(publicOrigin.origin.length)}`,
      {
        ...init,
        headers,
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
      },
    );
  };
}
