/**
 * Feature 83 FR-010 (BP-CRASH-EVENT-001, OL-05) - crash route templates are
 * derived from the KNOWN route shapes, never guessed from a segment's look.
 *
 * The known shapes are the `backend-http` operations of the operation
 * catalogue (`backend/operation-catalogue.json`, generated from the Nest
 * route metadata by scripts/generate-operation-catalogue.mjs and shipped next
 * to the compiled backend, the same file the ADR-007 boot probe reads).
 *
 * A raw request path is matched segment-by-segment against those shapes. A
 * segment is emitted only when it equals a LITERAL segment of the matching
 * route (the catalogue's own spelling is emitted, never the request's bytes);
 * every route parameter becomes `:id`. A path that matches no known route
 * collapses entirely to UNKNOWN_ROUTE_TEMPLATE, so a learner name, an email,
 * an IP address or a token in a request path cannot leave the process, even
 * when it looks like a route word. An unreadable catalogue fails closed: every
 * path collapses.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Every path that matches no known route collapses to this. */
export const UNKNOWN_ROUTE_TEMPLATE = '/:unknown-route';
/** The Nest global prefix every catalogued backend route carries. */
const GLOBAL_PREFIX = ['api', 'v1'] as const;
/** An SDK transaction name is `METHOD /path`; the method is kept. */
const METHOD_PREFIX = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) (?=\/)/;
const MAX_SEGMENTS = 32;

/** The catalogue shipped next to the compiled backend (same as the boot probe). */
export const ROUTE_CATALOGUE_PATH = resolve(
  __dirname,
  '..',
  '..',
  'operation-catalogue.json',
);

/** One known route: its segments, `null` where the route has a parameter. */
type KnownRoute = readonly (string | null)[];

export interface RouteTemplateMatcher {
  (path: string | null | undefined): string | null;
}

function segmentsOf(path: string): string[] {
  return path.split('/').filter((s) => s !== '');
}

/** Known `backend-http` route paths from the catalogue JSON; [] when unusable. */
export function knownRoutePaths(catalogueJson: string): string[] {
  try {
    const parsed = JSON.parse(catalogueJson) as { operations?: unknown };
    if (!Array.isArray(parsed.operations)) return [];
    const out: string[] = [];
    for (const op of parsed.operations as unknown[]) {
      const o = op as { surface?: unknown; path?: unknown };
      if (o?.surface === 'backend-http' && typeof o.path === 'string') {
        out.push(o.path);
      }
    }
    return out;
  } catch {
    return [];
  }
}

function compile(paths: readonly string[]): Map<number, KnownRoute[]> {
  const byLength = new Map<number, KnownRoute[]>();
  for (const path of new Set(paths)) {
    const route = segmentsOf(path).map((s) =>
      s.startsWith(':') || s === '*' ? null : s.toLowerCase(),
    );
    const list = byLength.get(route.length) ?? [];
    list.push(route);
    byLength.set(route.length, list);
  }
  return byLength;
}

/** The most specific known route (most literal matches) for the segments. */
function bestMatch(
  byLength: ReadonlyMap<number, readonly KnownRoute[]>,
  segs: readonly string[],
): KnownRoute | null {
  let best: KnownRoute | null = null;
  let bestLiterals = -1;
  const lower = segs.map((s) => s.toLowerCase());
  for (const route of byLength.get(segs.length) ?? []) {
    let literals = 0;
    let ok = true;
    for (let i = 0; i < route.length && ok; i++) {
      const lit = route[i];
      if (lit === null) continue;
      if (lit === lower[i]) literals++;
      else ok = false;
    }
    if (ok && literals > bestLiterals) {
      best = route;
      bestLiterals = literals;
    }
  }
  return best;
}

/**
 * Builds a matcher over the given known route paths. The request path may
 * carry the global prefix (`/api/v1/students/42`) or not (`/students/42`);
 * the template mirrors that form.
 */
export function routeTemplateMatcher(
  knownPaths: readonly string[],
): RouteTemplateMatcher {
  const byLength = compile(knownPaths);
  return (path) => {
    if (!path) return null;
    const noQuery = path.split('?')[0].split('#')[0];
    const method = METHOD_PREFIX.exec(noQuery)?.[0] ?? '';
    const rest = noQuery.slice(method.length);
    if (!rest.startsWith('/')) return method + UNKNOWN_ROUTE_TEMPLATE;
    const segs = segmentsOf(rest);
    if (segs.length > MAX_SEGMENTS) return method + UNKNOWN_ROUTE_TEMPLATE;
    const prefixed =
      segs.length >= GLOBAL_PREFIX.length &&
      GLOBAL_PREFIX.every((p, i) => segs[i].toLowerCase() === p);
    const full = prefixed ? segs : [...GLOBAL_PREFIX, ...segs];
    const route = bestMatch(byLength, full);
    if (route === null) return method + UNKNOWN_ROUTE_TEMPLATE;
    const shown = prefixed ? route : route.slice(GLOBAL_PREFIX.length);
    return method + '/' + shown.map((s) => s ?? ':id').join('/');
  };
}

let defaultMatcher: RouteTemplateMatcher | null = null;

/** The matcher over the shipped catalogue, loaded once; fails closed. */
export function catalogueRouteTemplate(
  path: string | null | undefined,
): string | null {
  if (defaultMatcher === null) {
    let text = '';
    try {
      text = readFileSync(ROUTE_CATALOGUE_PATH, 'utf8');
    } catch {
      text = '';
    }
    defaultMatcher = routeTemplateMatcher(knownRoutePaths(text));
  }
  return defaultMatcher(path);
}
