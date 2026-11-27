/**
 * PLATFORM_CATALOGUE reserved slug words (feature 36 decision O-36-3).
 *
 * The decided list names: platform, auth, api, admin, www, mail, app, support,
 * status, billing "and country/system words". The named words and the route
 * namespaces the platform already owns (CLAUDE.md "Route/Screen Ownership",
 * LB-29 app./mail. hosts) are listed here. The country-word set is NOT
 * enumerated: it needs the reviewed catalogue (open question in notes.md), and
 * this file must not guess it. Any change is a reviewed catalogue edit.
 */
export const PLATFORM_CATALOGUE_RESERVED_SLUGS_VERSION = 'o-36-3.r1';

export const PLATFORM_CATALOGUE_RESERVED_SLUGS: ReadonlySet<string> = new Set([
  // O-36-3 named words
  'platform',
  'auth',
  'api',
  'admin',
  'www',
  'mail',
  'app',
  'support',
  'status',
  'billing',
  // Platform-owned route namespaces (portal, marketing and platform admin)
  'portal',
  'pricing',
  'features',
  'contact',
  'privacy',
  'terms',
]);

/** Punycode labels are refused until a reviewed IDN policy exists. */
const RESERVED_PREFIXES = ['xn--'] as const;

export function isReservedSlug(slug: string): boolean {
  if (PLATFORM_CATALOGUE_RESERVED_SLUGS.has(slug)) return true;
  return RESERVED_PREFIXES.some((prefix) => slug.startsWith(prefix));
}
