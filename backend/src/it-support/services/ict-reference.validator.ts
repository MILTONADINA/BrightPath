import { registerDecorator, ValidationOptions } from 'class-validator';

/**
 * Feature 20 (BP-ICT-SERVICE-INVENTORY-001, FR-013; BP-ICT-INTEGRATION-ADMIN-001,
 * FR-012): reference values an ICT service record or integration change may
 * hold. A reference names something; it never carries a credential.
 *
 * O-20-2 (decided 2026-10-09) fixes the SHAPE of an approved reference: a closed
 * typed reference {kind from a versioned vocabulary, opaque identifier, optional
 * display label}, validated by DTO, never a URL with credentials, a secret or
 * free text used for routing.
 *
 * OPEN (DECISION::BP-ICT-SERVICE-INVENTORY-001, recorded in
 * .git/p5-stage/g3-ict-services-integration/notes.md): no accepted spec names
 * the members of the kind vocabulary. Deny-by-default: version 1 admits no
 * kind, so a request that supplies an approved reference is refused by DTO
 * validation until the architecture lane publishes the vocabulary. No value is
 * invented here.
 */
export const ICT_REFERENCE_KIND_VOCABULARY_VERSION = 1;
export const ICT_REFERENCE_KINDS_V1: readonly string[] = Object.freeze([]);

/** Opaque identifier: no whitespace, no slash, no scheme, no query string. */
export const ICT_OPAQUE_REFERENCE_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
export const ICT_OPAQUE_REFERENCE_MAX = 128;
export const ICT_REFERENCE_LABEL_MAX = 120;

/**
 * Secret-shaped markers. Mirrored by the `bp_ict_secret_shaped` SQL function in
 * the migration so the database refuses what the DTO refuses.
 */
const SECRET_MARKERS =
  /(password|passwd|pwd=|secret|token|bearer|api[_-]?key|apikey|private[_-]?key|client[_-]?secret|sk_live|sk_test|pk_live|rk_live|xox[abprs]-|ghp_|gho_|github_pat_|-----BEGIN)/i;
const CLOUD_ACCESS_KEY = /(AKIA|ASIA)[A-Z0-9]{16}/;
const JWT_SHAPE = /eyJ[A-Za-z0-9_-]{6,}/;
// Same accept set as /[a-z][a-z0-9+.-]*:\/\/[^/\s]*@/i, anchored on `://`
// with the scheme checked behind it. The plain form restarts at every letter
// of a long run with no `://` (quadratic; CWE-1333, SEC-F18 sibling).
export const URL_WITH_CREDENTIALS = /(?<=[a-z][a-z0-9+.-]*):\/\/[^/\s]*@/i;
const HIGH_ENTROPY_RUN = /[A-Za-z0-9+/]{32,}/;

/** True when `value` looks like it carries a credential or secret. */
export function isSecretShaped(value: string): boolean {
  return (
    SECRET_MARKERS.test(value) ||
    CLOUD_ACCESS_KEY.test(value) ||
    JWT_SHAPE.test(value) ||
    URL_WITH_CREDENTIALS.test(value) ||
    HIGH_ENTROPY_RUN.test(value)
  );
}

/** Opaque, bounded and not secret-shaped. */
export function isSafeOpaqueReference(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    ICT_OPAQUE_REFERENCE_PATTERN.test(value) &&
    !isSecretShaped(value)
  );
}

/** Display label: bounded, single line, no URL and not secret-shaped. */
export function isSafeReferenceLabel(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= ICT_REFERENCE_LABEL_MAX &&
    !/[\r\n\t]/.test(value) &&
    !/:\/\//.test(value) &&
    !isSecretShaped(value)
  );
}

/** Kind must be a member of the current versioned vocabulary (empty in v1). */
export function isAdmittedReferenceKind(value: unknown): value is string {
  return typeof value === 'string' && ICT_REFERENCE_KINDS_V1.includes(value);
}

function decorator(
  name: string,
  test: (value: unknown) => boolean,
  message: string,
  options?: ValidationOptions,
) {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name,
      target: object.constructor,
      propertyName,
      options: { message, ...options },
      validator: { validate: (value: unknown) => test(value) },
    });
}

export const IsIctOpaqueReference = (options?: ValidationOptions) =>
  decorator(
    'isIctOpaqueReference',
    isSafeOpaqueReference,
    '$property must be an opaque reference and must not carry a credential',
    options,
  );

export const IsIctReferenceLabel = (options?: ValidationOptions) =>
  decorator(
    'isIctReferenceLabel',
    isSafeReferenceLabel,
    '$property must be a short label and must not carry a credential or URL',
    options,
  );

export const IsIctReferenceKind = (options?: ValidationOptions) =>
  decorator(
    'isIctReferenceKind',
    isAdmittedReferenceKind,
    '$property is not in the approved reference vocabulary',
    options,
  );
