import type { OpenAPIObject } from '@nestjs/swagger';

const HTTP_METHODS = [
  'get',
  'put',
  'post',
  'delete',
  'options',
  'head',
  'patch',
  'trace',
] as const;

export const SERVICE_UNAVAILABLE_DESCRIPTION =
  'Service unavailable - a required database migration is pending ' +
  '(requireAppliedSchema fails closed) or a dependency is unavailable';

/**
 * Document the fail-closed 503 on every operation.
 *
 * Gated tables (e.g. the assessments soft-delete proxy) are reached through
 * services and helpers shared by many controllers, so a per-controller opt-in
 * cannot be complete: it silently omits every route that reaches the gate
 * indirectly. Operations that already document 503 keep their own text.
 */
export function applyGlobalServiceUnavailable(
  document: OpenAPIObject,
): OpenAPIObject {
  for (const pathItem of Object.values(document.paths)) {
    if (!pathItem) continue;
    for (const method of HTTP_METHODS) {
      const operation = pathItem[method];
      if (!operation) continue;
      operation.responses ??= {};
      operation.responses['503'] ??= {
        description: SERVICE_UNAVAILABLE_DESCRIPTION,
      };
    }
  }
  return document;
}
