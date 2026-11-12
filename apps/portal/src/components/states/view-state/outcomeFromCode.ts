/**
 * Feature 41 FR-006 (BP-UX-STATE-MODEL-001): code-only outcome mapping.
 *
 * A response is classified by its registered `code` and NEVER by HTTP status.
 * 503 is shared by the release guard (RELEASE_AUTHORITY_UNAVAILABLE) and
 * provider degradation (PROVIDER.SERVICE.DEGRADED); a status-only mapping would
 * collapse "feature unavailable, no retry" into "wait and reconcile". No
 * function here reads a status field.
 *
 * Source of the code table: CODE_TO_OUTCOME in
 * backend/src/common/ux-journeys/ui-outcome.policy.ts and the registered names
 * in backend/src/common/errors/error-codes.ts (the two underscore codes are the
 * strings the ReleaseAdmissionGuard and IdempotencyInterceptor emit today).
 *
 * An unknown or missing code is fail-closed: an `error` state that offers no
 * repeat of a mutation. Only a read may be re-read after an unknown failure.
 */
import {
  OUTCOME_TO_VIEW_STATE,
  type UiOutcomeClass,
  type ViewDescriptor,
  viewDescriptor,
} from './viewState';

/** Registered and working codes (feature 41 API table). */
export const UX_OUTCOME_CODES = {
  AUTH_REQUIRED: 'AUTH.SESSION.REQUIRED',
  AUTHORITY_REVOKED: 'AUTH.AUTHORITY.REVOKED',
  OPERATION_DISABLED: 'RELEASE.OPERATION.DISABLED',
  AUTHORITY_UNAVAILABLE: 'RELEASE.AUTHORITY.UNAVAILABLE',
  LEGACY_AUTHORITY_UNAVAILABLE: 'RELEASE_AUTHORITY_UNAVAILABLE',
  CLIENT_VERSION_UNSUPPORTED: 'CLIENT.VERSION.UNSUPPORTED',
  PROVIDER_DEGRADED: 'PROVIDER.SERVICE.DEGRADED',
  VERSION_CONFLICT: 'RECORD.VERSION.CONFLICT',
  OUTCOME_INDETERMINATE: 'OUTCOME.STATE.INDETERMINATE',
} as const;

/** Closed code table; a copy of the backend CODE_TO_OUTCOME. */
export const CODE_TO_OUTCOME: Readonly<Record<string, UiOutcomeClass>> = {
  [UX_OUTCOME_CODES.AUTH_REQUIRED]: 'unauthorized',
  'AUTH.TOKEN.EXPIRED': 'unauthorized',
  'AUTH.TOKEN.INVALID': 'unauthorized',
  'AUTH.SESSION.EXPIRED': 'unauthorized',
  [UX_OUTCOME_CODES.AUTHORITY_REVOKED]: 'revoked',
  [UX_OUTCOME_CODES.OPERATION_DISABLED]: 'disabled',
  [UX_OUTCOME_CODES.AUTHORITY_UNAVAILABLE]: 'disabled',
  [UX_OUTCOME_CODES.LEGACY_AUTHORITY_UNAVAILABLE]: 'disabled',
  [UX_OUTCOME_CODES.CLIENT_VERSION_UNSUPPORTED]: 'unsupported_version',
  [UX_OUTCOME_CODES.PROVIDER_DEGRADED]: 'provider_degraded',
  [UX_OUTCOME_CODES.VERSION_CONFLICT]: 'conflicted',
  'SYNC.CONFLICT': 'conflicted',
  [UX_OUTCOME_CODES.OUTCOME_INDETERMINATE]: 'indeterminate',
  IDEMPOTENCY_OUTCOME_INDETERMINATE: 'indeterminate',
};

/**
 * The seven rows of the feature 41 "Distinct outcome semantics" table. Each
 * row owns one outcome class; aliases are the other registered codes that
 * resolve to the same row. A test asserts no two rows share a UI action.
 */
export const OUTCOME_TABLE_ROWS: ReadonlyArray<{
  row: string;
  outcome: UiOutcomeClass;
  codes: readonly string[];
}> = [
  {
    row: 'Unauthenticated',
    outcome: 'unauthorized',
    codes: [UX_OUTCOME_CODES.AUTH_REQUIRED, 'AUTH.TOKEN.EXPIRED', 'AUTH.TOKEN.INVALID', 'AUTH.SESSION.EXPIRED'],
  },
  { row: 'Authority revoked', outcome: 'revoked', codes: [UX_OUTCOME_CODES.AUTHORITY_REVOKED] },
  {
    row: 'Operation disabled',
    outcome: 'disabled',
    codes: [
      UX_OUTCOME_CODES.OPERATION_DISABLED,
      UX_OUTCOME_CODES.AUTHORITY_UNAVAILABLE,
      UX_OUTCOME_CODES.LEGACY_AUTHORITY_UNAVAILABLE,
    ],
  },
  {
    row: 'Unsupported client version',
    outcome: 'unsupported_version',
    codes: [UX_OUTCOME_CODES.CLIENT_VERSION_UNSUPPORTED],
  },
  { row: 'Provider degraded', outcome: 'provider_degraded', codes: [UX_OUTCOME_CODES.PROVIDER_DEGRADED] },
  { row: 'Conflict', outcome: 'conflicted', codes: [UX_OUTCOME_CODES.VERSION_CONFLICT, 'SYNC.CONFLICT'] },
  {
    row: 'Indeterminate',
    outcome: 'indeterminate',
    codes: [UX_OUTCOME_CODES.OUTCOME_INDETERMINATE, 'IDEMPOTENCY_OUTCOME_INDETERMINATE'],
  },
];

/** A read may be re-read safely; a mutation may carry a non-idempotent effect. */
export type RequestKind = 'read' | 'mutation';

/** A mapped outcome: the descriptor to render plus the backend outcome class. */
export interface UxOutcome extends ViewDescriptor {
  outcome: UiOutcomeClass | 'unknown';
}

/** Extract the registered `code` from a platform error body, if present. */
export function codeOfBody(body: unknown): string | undefined {
  if (body === null || typeof body !== 'object') return undefined;
  const code = (body as { code?: unknown }).code;
  return typeof code === 'string' && code.length > 0 ? code : undefined;
}

function failClosed(kind: RequestKind, code?: string): UxOutcome {
  if (kind === 'read') {
    return { ...viewDescriptor('error', code), outcome: 'unknown' };
  }
  return {
    state: 'error',
    safeAction: 'none_fail_closed',
    allowsRepeat: false,
    outcome: 'unknown',
    ...(code ? { code } : {}),
  };
}

/**
 * Map a non-success (or 202 "with state") response by its registered code.
 * Unknown or missing code: fail-closed `error`; a mutation offers no repeat.
 */
export function outcomeFromCode(
  code: string | null | undefined,
  kind: RequestKind = 'mutation',
): UxOutcome {
  if (!code || !Object.prototype.hasOwnProperty.call(CODE_TO_OUTCOME, code)) {
    return failClosed(kind, code ?? undefined);
  }
  const outcome = CODE_TO_OUTCOME[code];
  return { ...viewDescriptor(OUTCOME_TO_VIEW_STATE[outcome], code), outcome };
}

/**
 * What reached the client. `transport_failure` means no platform response
 * body arrived (network, BFF unreachable). Interface-online is never treated
 * as backend reachability, and `ok` is the transport-level success flag only.
 */
export type ResponseLike =
  | { kind: 'transport_failure' }
  | { kind: 'response'; ok: boolean; body?: unknown };

/**
 * Map a whole response. HTTP status is deliberately absent from ResponseLike.
 * - transport failure on a read: error with re-read;
 * - transport failure on a mutation: indeterminate (it may have reached the
 *   server), status/reconcile, no repeat;
 * - a coded response: by code (a 2xx may carry OUTCOME.STATE.INDETERMINATE);
 * - an uncoded success: current for a read, committed for a mutation;
 * - an uncoded failure: fail-closed.
 */
export function outcomeFromResponse(res: ResponseLike, kind: RequestKind = 'mutation'): UxOutcome {
  if (res.kind === 'transport_failure') {
    if (kind === 'read') return { ...viewDescriptor('error'), outcome: 'unknown' };
    return { ...viewDescriptor('indeterminate'), outcome: 'indeterminate' };
  }
  const code = codeOfBody(res.body);
  if (code) {
    if (res.ok && !Object.prototype.hasOwnProperty.call(CODE_TO_OUTCOME, code)) {
      // A success body whose code is not an outcome code (domain detail only).
      return successOutcome(kind);
    }
    return outcomeFromCode(code, kind);
  }
  if (res.ok) return successOutcome(kind);
  return failClosed(kind);
}

function successOutcome(kind: RequestKind): UxOutcome {
  if (kind === 'read') return { ...viewDescriptor('current'), outcome: 'current' };
  return { ...viewDescriptor('committed'), outcome: 'committed' };
}
