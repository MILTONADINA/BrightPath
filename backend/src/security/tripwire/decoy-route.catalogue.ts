/**
 * ADR-013 (delegated decision, not owner-signed) — the closed list of decoy
 * routes. A decoy is a path no BrightPath client, document or integration
 * ever requests, so any request for one is a probe. None of them is a
 * mounted handler: a request for a decoy falls through to the same not-found
 * answer as any other unregistered path (see decoy-route-tripwire.helper.ts).
 *
 * Each decoy names a closed class, which is the only thing a hit reports.
 * The class becomes a label of the catalogued `tripwire_hit_total` signal, so
 * the label set stays bounded and carries no identifier.
 *
 * Rules for this list (enforced by decoy-route-tripwire.spec.ts):
 * - exact, case-sensitive paths; no pattern, wildcard or parameter;
 * - no decoy under the API prefix may share its first segment with any
 *   mounted controller route, so a decoy can never shadow or be shadowed by a
 *   real handler;
 * - a decoy is never published: not in OpenAPI, the portal or the docs.
 */

export const DECOY_CLASSES = [
  /** A fake operator or super-admin surface. Targeted reconnaissance. */
  'admin_console',
  /** A fake debug, dump or export endpoint. Targeted reconnaissance. */
  'debug_dump',
  /** A secret or source file a misconfigured host might serve. */
  'secret_file',
  /** A third-party CMS or database console path. Mostly internet noise. */
  'cms_probe',
] as const;
export type DecoyClass = (typeof DECOY_CLASSES)[number];

export interface DecoyRoute {
  readonly path: string;
  readonly decoyClass: DecoyClass;
}

export const DECOY_ROUTES: readonly DecoyRoute[] = Object.freeze([
  { path: '/api/v1/superadmin/console', decoyClass: 'admin_console' },
  { path: '/api/v1/sysadmin/users/export', decoyClass: 'admin_console' },
  { path: '/api/v1/debug/config', decoyClass: 'debug_dump' },
  { path: '/api/v1/dev/db-dump', decoyClass: 'debug_dump' },
  { path: '/api/v1/.env', decoyClass: 'secret_file' },
  { path: '/.env', decoyClass: 'secret_file' },
  { path: '/.git/config', decoyClass: 'secret_file' },
  { path: '/backup.sql', decoyClass: 'secret_file' },
  { path: '/wp-login.php', decoyClass: 'cms_probe' },
  { path: '/phpmyadmin/index.php', decoyClass: 'cms_probe' },
] as DecoyRoute[]);

const BY_PATH: ReadonlyMap<string, DecoyClass> = new Map(
  DECOY_ROUTES.map((d) => [d.path, d.decoyClass]),
);

/** Longest decoy path; anything longer is never looked up. */
const MAX_DECOY_PATH = Math.max(...DECOY_ROUTES.map((d) => d.path.length));

/**
 * The decoy class for an exact request path, or null. One trailing slash is
 * tolerated; case, encoding and every other variation is not a match (the
 * request still gets the ordinary not-found answer, it is just not counted).
 */
export function decoyClassFor(path: unknown): DecoyClass | null {
  if (typeof path !== 'string' || path.length > MAX_DECOY_PATH + 1) {
    return null;
  }
  const exact = BY_PATH.get(path);
  if (exact) return exact;
  if (path.length > 1 && path.endsWith('/')) {
    return BY_PATH.get(path.slice(0, -1)) ?? null;
  }
  return null;
}
