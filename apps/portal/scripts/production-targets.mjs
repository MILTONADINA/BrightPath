/**
 * The one registry of protected production identifiers (INV-SEC-045).
 *
 * Tests, crawlers and operator tooling consult this module to decide whether a
 * target is the live system. It is data plus pure predicates: nothing here
 * reads the environment or the network.
 *
 * Why digests and claims instead of literals for keys: a publishable key is
 * client-safe by design, but repeating it in every guard and fixture would make
 * the very files that refuse production look like they default to it. Only the
 * project reference and the application hosts are held as literals; a key is
 * recognised by its SHA-256 or by the `ref` claim of a JWT-shaped key.
 *
 * Maintenance: when a production project, custom domain or application host is
 * created, add it here in the same change. When a live publishable key is issued
 * or rotated, add the new key's SHA-256 and keep the old digests: a key is only
 * refused by digest (or by a JWT `ref` claim), so until the new digest is here a
 * custom domain in front of the live project plus the new key passes the key
 * check, and an older checkout still holding the old key stops being recognised.
 * The project reference and host refusals do not depend on it. Removing an entry
 * weakens every guard and the repository scan that consume it, so it needs a
 * reviewed reason.
 */
import { createHash } from 'node:crypto';

/** Supabase project references of live (production) projects. */
export const PRODUCTION_SUPABASE_REFS = Object.freeze(['goyccjlekcczyyjipcqx']);

/** Live application hosts (portal, API, marketing). */
export const PRODUCTION_APPLICATION_HOSTS = Object.freeze([
  'bright-path-ten.vercel.app',
  'brightpath-backend-delta.vercel.app',
  'marketing-plum-sigma.vercel.app',
]);

/** SHA-256 (hex) of each live publishable key; the key itself is not repeated. */
export const PRODUCTION_PUBLISHABLE_KEY_SHA256 = Object.freeze([
  '1de80e485bde04a000bded445761aef845bf203a6f9e0ba07f66c58b2b413e34',
]);

/** Exact hostnames that name a live system. */
export const PRODUCTION_HOSTS = new Set([
  ...PRODUCTION_APPLICATION_HOSTS,
  ...PRODUCTION_SUPABASE_REFS.map((ref) => `${ref}.supabase.co`),
]);

function normalizeHost(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\.+$/, '');
}

/**
 * True for a live host, any subdomain of one, and any host that carries a
 * production project reference as a DNS label (`db.<ref>.supabase.co`,
 * `<ref>.functions.supabase.co`, `<ref>.supabase.in`).
 */
export function isProductionHostname(hostname) {
  const host = normalizeHost(hostname);
  if (!host) return false;
  for (const protectedHost of PRODUCTION_HOSTS) {
    if (host === protectedHost || host.endsWith(`.${protectedHost}`)) return true;
  }
  const labels = host.split('.');
  return PRODUCTION_SUPABASE_REFS.some((ref) => labels.includes(ref));
}

/** True when free text (a project id, a connection string) names a live project. */
export function mentionsProductionRef(value) {
  const text = String(value ?? '').toLowerCase();
  return PRODUCTION_SUPABASE_REFS.some((ref) => text.includes(ref));
}

/** True when the value is a live publishable key (compared by digest). */
export function isProductionPublishableKey(value) {
  const key = String(value ?? '').trim();
  if (!key) return false;
  const digest = createHash('sha256').update(key).digest('hex');
  return PRODUCTION_PUBLISHABLE_KEY_SHA256.includes(digest);
}

/** The `ref` claim of a JWT-shaped Supabase key, or undefined for any other shape. */
export function jwtRefClaim(token) {
  const parts = String(token ?? '').trim().split('.');
  if (parts.length !== 3) return undefined;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return typeof payload?.ref === 'string' ? payload.ref : undefined;
  } catch {
    return undefined;
  }
}

/** True when a legacy JWT key was issued by a live project. */
export function isProductionJwt(token) {
  const ref = jwtRefClaim(token);
  return ref !== undefined && PRODUCTION_SUPABASE_REFS.includes(ref.toLowerCase());
}
