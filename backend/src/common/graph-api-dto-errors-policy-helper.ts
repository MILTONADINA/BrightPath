/**
 * BPB-API-DTO-ERRORS D2 - policy-input boundary (non-activating).
 *
 * Pure verdict for one operation's input policy: it is admissible to a release
 * profile only when it binds a request DTO (when it takes a body), declares an
 * explicit response schema and relies on the current authority-field
 * denylist. No I/O, no Nest, no clock; it enables nothing by itself. The
 * controller-contract invariant (controller-response-schema-invariant.spec.ts)
 * asks it for the verdict of every scanned route.
 *
 * Spec: features/feature-53-api-dto-errors.md FR-001 and FR-004.
 */
import { AUTHORITY_FIELD_DENYLIST_VERSION } from './validation/authority-field-denylist';

export type ApiDtoErrorsPolicyViolation =
  | 'REQUEST_DTO_MISSING'
  | 'RESPONSE_SCHEMA_MISSING'
  | 'AUTHORITY_DENYLIST_MISSING'
  | 'AUTHORITY_DENYLIST_STALE'
  | 'RESPONSE_NOT_PROJECTED';

export interface ApiDtoErrorsOperationPolicy {
  operationId: string;
  /** True when the operation reads a request body. */
  takesBody: boolean;
  /** Name of the class-validator request DTO bound to the body, if any. */
  requestDto: string | null | undefined;
  /** True when the operation declares an explicit Swagger response schema. */
  hasResponseSchema: boolean;
  /** Version of the authority-field denylist the operation relies on. */
  authorityDenylistVersion: number | null | undefined;
  /**
   * FR-006: the operation's body is projected onto its response DTO (or it
   * has no body). Leave undefined where the caller does not assess it.
   */
  projectsResponse?: boolean;
}

export interface ApiDtoErrorsPolicyVerdict {
  admissible: boolean;
  violations: ApiDtoErrorsPolicyViolation[];
}

/** Body types that are not a validated DTO class. */
const NON_DTO_TYPES = new Set([
  'any',
  'object',
  'unknown',
  'string',
  'number',
  'boolean',
  'Record',
  'Object',
  'Buffer',
]);

export function evaluateApiDtoErrorsOperationPolicy(
  policy: ApiDtoErrorsOperationPolicy,
): ApiDtoErrorsPolicyVerdict {
  const violations: ApiDtoErrorsPolicyViolation[] = [];
  const dto = policy.requestDto?.trim();
  if (policy.takesBody && (!dto || NON_DTO_TYPES.has(dto))) {
    violations.push('REQUEST_DTO_MISSING');
  }
  if (!policy.hasResponseSchema) violations.push('RESPONSE_SCHEMA_MISSING');
  if (policy.authorityDenylistVersion == null) {
    violations.push('AUTHORITY_DENYLIST_MISSING');
  } else if (
    policy.authorityDenylistVersion !== AUTHORITY_FIELD_DENYLIST_VERSION
  ) {
    violations.push('AUTHORITY_DENYLIST_STALE');
  }
  if (policy.projectsResponse === false) {
    violations.push('RESPONSE_NOT_PROJECTED');
  }
  return { admissible: violations.length === 0, violations };
}
