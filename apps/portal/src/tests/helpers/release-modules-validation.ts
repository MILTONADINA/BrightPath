/**
 * INV-AUTHZ-034 — validation of the release module registry against the facts
 * it claims: the backend operation catalogue, the portal's real routes, and the
 * portal API source that makes the calls.
 *
 * Reading these from disk, rather than restating them in the test, is what makes
 * an entry checkable: a typo'd operation id, a retired operation, a route that
 * no longer exists, or an operation the cited screen does not actually call all
 * fail here instead of silently hiding (or admitting) a screen.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { RouteObject } from 'react-router-dom';
import type { ReleaseModule } from '@/lib/release/release-modules';
import { releaseRouteOwns } from '@/lib/release/release-route-policy';

const REPO_ROOT = path.resolve(__dirname, '../../../../..');
const PORTAL_SRC = path.resolve(__dirname, '../..');
const CATALOGUE_FILE = path.join(
  REPO_ROOT,
  'backend/src/release-authority/operation-catalogue.generated.ts',
);

export interface CatalogueOperation {
  readonly id: string;
  readonly kind: string;
  readonly auth: string;
  readonly bindings: readonly (readonly [string, string])[];
}

export interface CatalogueView {
  readonly operations: ReadonlyMap<string, CatalogueOperation>;
  readonly retired: ReadonlySet<string>;
}

/** The generated catalogue is JSON inside a `String.raw` template literal. */
export function parseCatalogueSource(source: string): CatalogueView {
  const match = source.match(/String\.raw`([\s\S]*)`;/);
  if (!match) throw new Error('operation catalogue source has no String.raw payload');
  const data = JSON.parse(match[1]) as {
    entries: CatalogueOperation[];
    retired: string[];
  };
  return {
    operations: new Map(data.entries.map((entry) => [entry.id, entry])),
    retired: new Set(data.retired),
  };
}

export function loadCatalogue(): CatalogueView {
  return parseCatalogueSource(readFileSync(CATALOGUE_FILE, 'utf8'));
}

export interface ApiCall {
  readonly method: string;
  readonly segments: readonly string[];
}

const BACKEND_CALL =
  /backendApi\s*\.\s*(get|post|put|patch|delete)\s*(?:<[^()]*?>)?\s*\(\s*(['"`])((?:\\.|(?!\2).)*)\2/gs;

function pathSegments(raw: string): string[] {
  return raw
    .split('?')[0]
    .replace(/^\/api\/v1/, '')
    .split('/')
    .filter(Boolean);
}

/** Every `backendApi.<verb>(path)` call in the given portal-relative files. */
export function portalApiCalls(relativeFiles: readonly string[]): ApiCall[] {
  return relativeFiles.flatMap((file) => {
    const source = readFileSync(path.join(PORTAL_SRC, file), 'utf8');
    return [...source.matchAll(BACKEND_CALL)].map((match) => ({
      method: match[1].toUpperCase(),
      segments: pathSegments(match[3].replace(/\$\{[^}]*\}/g, '*')),
    }));
  });
}

/** A catalogue binding matches a call on verb and path, `:param` and `*` free. */
export function bindingMatchesCall(
  binding: readonly [string, string],
  call: ApiCall,
): boolean {
  const [method, bindingPath] = binding;
  const segments = pathSegments(bindingPath);
  return (
    method.toUpperCase() === call.method &&
    segments.length === call.segments.length &&
    segments.every(
      (segment, index) =>
        segment.startsWith(':') || call.segments[index] === '*' || segment === call.segments[index],
    )
  );
}

/** Every full path a route tree can match, parents joined to children. */
export function collectRoutePaths(routes: readonly RouteObject[], parent = ''): string[] {
  return routes.flatMap((route) => {
    const own = route.path ?? '';
    const full = own.startsWith('/')
      ? own
      : [parent.replace(/\/+$/, ''), own].filter(Boolean).join('/') || '/';
    return [full, ...collectRoutePaths(route.children ?? [], full)];
  });
}

export interface RegistryContext {
  readonly catalogue: CatalogueView;
  readonly evidence: Readonly<Record<string, readonly string[]>>;
  readonly routePaths: readonly string[];
  readonly shellRoutes: readonly string[];
  /** The roles that own a route in the capability table. */
  readonly roleOwners: (route: string) => readonly string[];
}

export function validateReleaseModules(
  modules: readonly ReleaseModule[],
  context: RegistryContext,
): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const owners = new Map<string, string>();

  for (const module of modules) {
    const label = `module ${JSON.stringify(module.id)}`;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(module.id)) problems.push(`${label} id is not kebab-case`);
    if (ids.has(module.id)) problems.push(`${label} is declared twice`);
    ids.add(module.id);

    if (module.routes.length === 0) problems.push(`${label} owns no route`);
    for (const route of module.routes) {
      if (!/^\/[a-z0-9][a-z0-9/-]*$/.test(route) || route.endsWith('/') || route.includes('//')) {
        problems.push(`${label} route ${JSON.stringify(route)} is not a plain lower-case prefix`);
        continue;
      }
      const owner = owners.get(route);
      if (owner) problems.push(`${label} route ${route} is already owned by ${owner}`);
      owners.set(route, module.id);
      if (context.shellRoutes.some((shell) => releaseRouteOwns(shell, route))) {
        problems.push(`${label} route ${route} is a shell route and cannot be gated`);
      }
      if (!context.routePaths.some((candidate) => releaseRouteOwns(route, candidate))) {
        problems.push(`${label} route ${route} matches no portal route`);
      } else if (context.roleOwners(route).length === 0) {
        // A route no role may open is unreachable whatever a profile enables.
        problems.push(`${label} route ${route} is owned by no role, so no user can reach it`);
      }
    }

    if (module.operations.length === 0) {
      problems.push(`${label} declares no operations, which would admit it under every profile`);
    }
    if (new Set(module.operations).size !== module.operations.length) {
      problems.push(`${label} lists an operation twice`);
    }
    const evidenceFiles = context.evidence[module.id];
    if (!evidenceFiles || evidenceFiles.length === 0) {
      problems.push(`${label} has no evidence files`);
    }
    const calls = evidenceFiles ? portalApiCalls(evidenceFiles) : [];

    for (const operation of module.operations) {
      const entry = context.catalogue.operations.get(operation);
      if (!entry) {
        problems.push(`${label} operation ${operation} is not in the catalogue`);
        continue;
      }
      if (context.catalogue.retired.has(operation)) {
        problems.push(`${label} operation ${operation} is retired`);
      }
      if (entry.kind !== 'HTTP_ROUTE') {
        problems.push(`${label} operation ${operation} is not an HTTP route`);
        continue;
      }
      if (
        !entry.bindings.some((binding) => calls.some((call) => bindingMatchesCall(binding, call)))
      ) {
        problems.push(`${label} operation ${operation} is not called by its evidence files`);
      }
    }
  }
  return problems;
}
