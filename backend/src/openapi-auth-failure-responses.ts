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

/**
 * INV-TENANCY-012: every authenticated operation can refuse a missing actor
 * (requireActorId -> 401) or missing tenant / insufficient role
 * (requireTenantId, RolesGuard -> 403). Declare both on every operation that
 * carries a security requirement, without overriding a response the
 * controller already documents. Public operations (no security) are untouched.
 */
export function applyAuthFailureResponses(
  document: OpenAPIObject,
): OpenAPIObject {
  for (const pathItem of Object.values(document.paths)) {
    if (!pathItem) continue;
    for (const method of HTTP_METHODS) {
      const operation = pathItem[method];
      if (!operation?.security?.length) continue;
      operation.responses['401'] ??= { description: 'Unauthorized' };
      operation.responses['403'] ??= { description: 'Forbidden' };
    }
  }
  return document;
}
