import { ErrorCode } from '../errors/error-codes';
import {
  isRegisteredErrorCode,
  projectErrorCode,
  UxNextAction,
} from '../errors/error-user-keys';

/**
 * Feature 40 FR-009 / FR-010 / FR-011 (BP-UX-ERROR-RECOVERY-001,
 * BP-UX-FORM-INPUT-001): pure error-envelope facets.
 *
 * - Field errors are `{path, code}` and NEVER carry the submitted value, so a
 *   client can keep the entered input and name the field without the server
 *   echoing (possibly sensitive) data back.
 * - Pre-authentication routes collapse every "account exists / does not
 *   exist" signal into one neutral envelope (`neutralizePreAuthError` for a
 *   generic pre-auth form; `neutralizePreAuthCeremonyError` for the closed set
 *   of credential ceremonies, applied by the global exception filter).
 * - An unknown provider outcome is a reconcile state with CHECK_STATUS; a
 *   charge-again / retry action is never offered.
 *
 * No I/O, no clock, no Nest: the global filter and services call these.
 */

export type UxFieldErrorCode =
  | ErrorCode.VALIDATION_FIELD_REQUIRED
  | ErrorCode.VALIDATION_FIELD_INVALID;

export interface UxFieldError {
  path: string;
  code: UxFieldErrorCode;
}

/** class-validator constraint names that mean "missing", not "malformed". */
const REQUIRED_CONSTRAINTS = new Set([
  'isDefined',
  'isNotEmpty',
  'arrayNotEmpty',
]);

interface RawValidationEntry {
  field?: unknown;
  property?: unknown;
  constraints?: unknown;
  children?: unknown;
}

function asEntries(value: unknown): RawValidationEntry[] {
  return Array.isArray(value)
    ? value.filter(
        (e): e is RawValidationEntry => typeof e === 'object' && e !== null,
      )
    : [];
}

function codeFor(constraints: unknown): UxFieldErrorCode {
  if (constraints && typeof constraints === 'object') {
    // `whitelistValidation` (an unexpected property) stays FIELD_INVALID.
    if (Object.keys(constraints).some((n) => REQUIRED_CONSTRAINTS.has(n))) {
      return ErrorCode.VALIDATION_FIELD_REQUIRED;
    }
  }
  return ErrorCode.VALIDATION_FIELD_INVALID;
}

/**
 * Convert the ValidationPipe exceptionFactory output (`{field, constraints,
 * children?}`) or raw class-validator errors (`{property, ...}`) into
 * `{path, code}` entries. Nested children produce dotted paths. Values are
 * never read. Bounded to 100 entries so a hostile payload cannot inflate the
 * envelope.
 */
export function toUxFieldErrors(raw: unknown, prefix = ''): UxFieldError[] {
  const out: UxFieldError[] = [];
  for (const entry of asEntries(raw)) {
    const name = entry.field ?? entry.property;
    if (typeof name !== 'string' || name === '') continue;
    const path = prefix ? `${prefix}.${name}` : name;
    const children = asEntries(entry.children);
    if (entry.constraints && Object.keys(entry.constraints).length > 0) {
      out.push({ path, code: codeFor(entry.constraints) });
    }
    if (children.length > 0) out.push(...toUxFieldErrors(children, path));
    if (out.length >= 100) break;
  }
  return out.slice(0, 100);
}

/**
 * The legacy `error.errors.fields` array, with every submitted value removed.
 * String entries pass through; object entries keep only their field name,
 * constraint messages and (recursively) children, so a raw class-validator
 * `ValidationError` (which carries `value` and `target`) can never echo the
 * entered input back. Bounded to 100 entries per level and depth 8.
 */
export function withoutSubmittedValues(raw: unknown, depth = 0): unknown[] {
  if (!Array.isArray(raw) || depth > 8) return [];
  return raw.slice(0, 100).flatMap((entry): unknown[] => {
    if (typeof entry === 'string') return [entry];
    if (typeof entry !== 'object' || entry === null) return [];
    const e = entry as RawValidationEntry;
    const name = e.field ?? e.property;
    const out: Record<string, unknown> = {};
    if (typeof name === 'string') out.field = name;
    if (e.constraints && typeof e.constraints === 'object') {
      out.constraints = e.constraints;
    }
    const children = withoutSubmittedValues(e.children, depth + 1);
    if (children.length > 0) out.children = children;
    return [out];
  });
}

// ------------------------------------------------------ pre-auth disclosure

/**
 * Codes whose presence or absence on a pre-authentication route would reveal
 * whether an account (or tenant, or person) exists.
 */
const EXISTENCE_REVEALING = new Set<string>([
  ErrorCode.RESOURCE_NOT_FOUND,
  ErrorCode.RESOURCE_ALREADY_EXISTS,
  ErrorCode.STUDENT_NOT_FOUND,
  ErrorCode.STUDENT_ALREADY_EXISTS,
  ErrorCode.TENANT_NOT_FOUND,
  ErrorCode.TENANT_SUSPENDED,
  ErrorCode.AUTH_MFA_REQUIRED,
  ErrorCode.AUTH_ROLE_INSUFFICIENT,
  ErrorCode.AUTH_TENANT_MISMATCH,
  'NOT_FOUND',
  'CONFLICT',
  'FORBIDDEN',
]);

export interface UxNeutralPreAuthError {
  status: 400;
  code: 'BAD_REQUEST';
  message: string;
  next_action: UxNextAction;
}

/** One envelope for "unknown account", "wrong password", "already exists". */
export const PRE_AUTH_NEUTRAL_ERROR: Readonly<UxNeutralPreAuthError> =
  Object.freeze({
    status: 400,
    code: 'BAD_REQUEST',
    message:
      'We could not complete this request. Check the details and try again.',
    next_action: 'CORRECT_FIELDS',
  });

/**
 * Returns the neutral envelope when `code` could disclose account existence on
 * a pre-auth route; otherwise null (the caller keeps its own envelope).
 * Rate-limit and validation codes stay as they are: neither depends on whether
 * the account exists.
 */
export function neutralizePreAuthError(
  code: string,
  status: number,
): UxNeutralPreAuthError | null {
  if (EXISTENCE_REVEALING.has(code)) return { ...PRE_AUTH_NEUTRAL_ERROR };
  if (status === 401 || status === 403 || status === 404 || status === 409) {
    return { ...PRE_AUTH_NEUTRAL_ERROR };
  }
  return null;
}

// ------------------------------------------- pre-auth credential ceremonies

/**
 * The closed set of pre-authentication credential ceremonies (route paths
 * below the global `api/v1` prefix). On these routes an unknown account, a
 * wrong credential, a consumed ceremony and an "already exists" answer must be
 * indistinguishable. Generic intake denials (route disabled, CSRF/origin) are
 * not account-dependent and keep their own envelope.
 */
export const UX_PRE_AUTH_CEREMONY_ROUTES: readonly string[] = Object.freeze([
  'auth/web-session/login',
  'auth/passkeys/authentication/options',
  'auth/passkeys/authentication/verify',
]);

const GLOBAL_PREFIX = /^\/?(?:api\/v1\/)?/;

/** True for a pre-auth ceremony path (query string already removed). */
export function isPreAuthCeremonyPath(path: string): boolean {
  if (typeof path !== 'string') return false;
  let p = path.replace(GLOBAL_PREFIX, '');
  // Trailing slashes trimmed by hand: /\/+$/ restarts at every slash of a long
  // run that is not at the end, quadratic on a pre-auth request path
  // (CWE-1333, SEC-F18 sibling).
  let end = p.length;
  while (end > 0 && p.charCodeAt(end - 1) === 0x2f) end -= 1;
  p = p.slice(0, end);
  return UX_PRE_AUTH_CEREMONY_ROUTES.includes(p);
}

export interface UxPreAuthCeremonyError {
  /**
   * 401: the credential ceremony's documented failure status. Wrong
   * credential and unknown account both already end here; every other
   * existence-revealing answer is folded into the same status.
   */
  status: 401;
  code: 'UNAUTHORIZED';
  message: string;
  user_key: 'errors.pre_auth.not_completed';
  next_action: 'SIGN_IN_AGAIN';
}

export const PRE_AUTH_CEREMONY_NEUTRAL_ERROR: Readonly<UxPreAuthCeremonyError> =
  Object.freeze({
    status: 401,
    code: 'UNAUTHORIZED',
    message:
      'We could not sign you in with those details. Check them and try again.',
    user_key: 'errors.pre_auth.not_completed',
    next_action: 'SIGN_IN_AGAIN',
  });

/**
 * The one envelope a pre-auth ceremony returns for any answer that could
 * disclose whether an account exists (401, 409 or an existence-revealing
 * registered code). Null for rate limits, validation, intake denials (generic
 * 403/404) and server faults, which do not depend on the account.
 */
export function neutralizePreAuthCeremonyError(
  code: string,
  status: number,
): UxPreAuthCeremonyError | null {
  const registeredExistenceCode =
    EXISTENCE_REVEALING.has(code) && isRegisteredErrorCode(code);
  if (status === 401 || status === 409 || registeredExistenceCode) {
    return { ...PRE_AUTH_CEREMONY_NEUTRAL_ERROR };
  }
  return null;
}

// --------------------------------------------------------- unknown outcome

export const UX_FORBIDDEN_UNKNOWN_OUTCOME_ACTIONS = [
  'CHARGE_AGAIN',
  'RETRY_PAYMENT',
  'PAY_AGAIN',
  'RETRY',
] as const;

export interface UxUnknownOutcome {
  code: ErrorCode.UX_RECONCILE_REQUIRED;
  user_key: string;
  next_action: 'CHECK_STATUS';
  /** The original reference the user reconciles by; never regenerated. */
  reference: string;
  actions: readonly ['CHECK_STATUS'];
}

/**
 * Projection for an ambiguous provider result (timeout, 5xx after send,
 * ambiguous callback). The only offered action is CHECK_STATUS.
 */
export function unknownProviderOutcome(reference: string): UxUnknownOutcome {
  if (typeof reference !== 'string' || reference.trim() === '') {
    throw new TypeError('An unknown outcome needs its original reference');
  }
  return {
    code: ErrorCode.UX_RECONCILE_REQUIRED,
    user_key: projectErrorCode(ErrorCode.UX_RECONCILE_REQUIRED).user_key,
    next_action: 'CHECK_STATUS',
    reference,
    actions: ['CHECK_STATUS'] as const,
  };
}

/** True when an action list would let the user repeat an unknown effect. */
export function offersChargeAgain(actions: readonly string[]): boolean {
  return actions.some((a) =>
    (UX_FORBIDDEN_UNKNOWN_OUTCOME_ACTIONS as readonly string[]).includes(
      a.toUpperCase(),
    ),
  );
}

/** user_key / next_action for an envelope code; null for unregistered codes. */
export function envelopeHints(
  code: string,
): { user_key: string; next_action: UxNextAction } | null {
  if (!isRegisteredErrorCode(code)) return null;
  const p = projectErrorCode(code);
  return { user_key: p.user_key, next_action: p.next_action };
}
