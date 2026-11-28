/**
 * Feature 39 (FR-008): exact compiled-binding identity of a Nest route
 * handler, derived from the same decorator metadata Nest uses to register the
 * route. The identity is `METHOD /api/v1/<controller path>/<handler path>`,
 * identical to the generator's `backend:<binding>` ids in
 * backend/operation-catalogue.json. Never a prefix, family or class name.
 */
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import type { CompiledBinding } from '../common/release-operation-catalogue.helper';
import { scalarText } from '../common/scalar-text.helper';

/** Global prefix applied in backend/src/app-setup.ts (`setGlobalPrefix`). */
export const GLOBAL_ROUTE_PREFIX = 'api/v1';

type AnyFn = (...args: unknown[]) => unknown;

function pathList(value: unknown): string[] {
  if (value === undefined || value === null) return [''];
  if (Array.isArray(value))
    return value.length === 0 ? [''] : value.map(String);
  return [scalarText(value)];
}

/** Same composition as joinRoutePath in scripts/generate-operation-catalogue.mjs. */
export function joinRoutePath(...segments: string[]): string {
  const parts = segments
    .flatMap((s) => s.split('/'))
    .filter((s) => s.length > 0);
  return '/' + parts.join('/');
}

export function isRouteHandler(handler: unknown): handler is AnyFn {
  return (
    typeof handler === 'function' &&
    Reflect.getMetadata(METHOD_METADATA, handler) !== undefined
  );
}

/**
 * Every binding one handler serves. Empty when the function carries no route
 * metadata (not an HTTP handler), which callers treat as UNMAPPED.
 */
export function handlerBindings(
  controller: unknown,
  handler: unknown,
): string[] {
  if (typeof controller !== 'function' || !isRouteHandler(handler)) return [];
  const methodCode = Reflect.getMetadata(
    METHOD_METADATA,
    handler,
  ) as RequestMethod;
  const method = RequestMethod[methodCode];
  if (typeof method !== 'string') return [];
  const out = new Set<string>();
  for (const base of pathList(Reflect.getMetadata(PATH_METADATA, controller))) {
    for (const sub of pathList(Reflect.getMetadata(PATH_METADATA, handler))) {
      out.add(`${method} ${joinRoutePath(GLOBAL_ROUTE_PREFIX, base, sub)}`);
    }
  }
  return [...out].sort();
}

/**
 * The single binding of the current request. When a handler serves several
 * paths, the matched express route pattern disambiguates; if that is not
 * possible the result is null and the gate denies (fail closed).
 */
export function requestBinding(
  controller: unknown,
  handler: unknown,
  matchedRoutePath: string | undefined,
): string | null {
  const bindings = handlerBindings(controller, handler);
  if (bindings.length === 1) return bindings[0];
  if (bindings.length === 0 || !matchedRoutePath) return null;
  const matched = bindings.filter(
    (b) => b.slice(b.indexOf(' ') + 1) === joinRoutePath(matchedRoutePath),
  );
  return matched.length === 1 ? matched[0] : null;
}

export interface DiscoveredController {
  metatype: unknown;
  /** Route handler functions found on the controller prototype. */
  handlers: readonly unknown[];
}

/** Deduplicated, sorted compiled bindings of the running artifact member. */
export function compiledBindingsOf(
  controllers: readonly DiscoveredController[],
  artifactMember: string,
): CompiledBinding[] {
  const seen = new Set<string>();
  for (const c of controllers) {
    for (const h of c.handlers) {
      for (const b of handlerBindings(c.metatype, h)) seen.add(b);
    }
  }
  return [...seen]
    .sort()
    .map((binding) => ({ binding, artifact_member: artifactMember }));
}
