/**
 * BPA-NATIVE-OFFLINE-JOURNEYS D2 - policy-input and target-contract boundary
 * (non-activating).
 *
 * Pure verdict functions for feature 25 (features/feature-25-native-offline-
 * journeys.md, FR-001..FR-009): registry completeness, client classification
 * of any HTTP answer (including unknown codes/versions, proxy HTML, malformed,
 * oversized, timeout and lost responses), the never-delete intent transition,
 * the five distinct side states, identity-opaque pre-auth copy, the
 * no-charge-again rule and lost-response identity retention.
 *
 * No I/O: no Prisma, no Nest, no clock, no network. It enables no route and
 * grants no authority. The registry it checks is the one in
 * common/errors/error-contract.registry.ts.
 */
import { ERROR_STATUS_MAP, ErrorCode } from './errors/error-codes';
import {
  ERROR_CLIENT_TRANSITIONS,
  ERROR_DISCLOSURE,
  ERROR_ENVELOPE_VERSION,
  ERROR_RECONCILIATION,
  ERROR_RETRYABILITY,
  type ErrorClientTransition,
  type ErrorRegistryEntry,
  registryEntryFor,
} from './errors/error-contract.registry';

const CODE_SHAPE = /^[A-Z][A-Z_]*(\.[A-Z][A-Z_]*){1,3}$/;

/** FR-002: every entry binds every field; codes unique; statuses canonical. */
export function registryProblems(
  entries: readonly ErrorRegistryEntry[],
): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const known = new Set<string>(Object.values(ErrorCode));
  for (const e of entries) {
    if (seen.has(e.code)) problems.push(`${e.code}: duplicate code`);
    seen.add(e.code);
    if (!CODE_SHAPE.test(e.code)) problems.push(`${e.code}: not namespaced`);
    if (!Number.isInteger(e.status) || e.status < 400 || e.status > 599) {
      problems.push(`${e.code}: status is not an error status`);
    }
    if (known.has(e.code)) {
      const canonical = ERROR_STATUS_MAP[e.code as ErrorCode];
      if (canonical !== e.status) {
        problems.push(`${e.code}: status differs from ERROR_STATUS_MAP`);
      }
    }
    if (!e.meaning.trim()) problems.push(`${e.code}: no meaning`);
    if (!/^error\.[a-z_.]+$/.test(e.message_key)) {
      problems.push(`${e.code}: message_key is not a localization key`);
    }
    if (!ERROR_RETRYABILITY.includes(e.retryability)) {
      problems.push(`${e.code}: unknown retryability`);
    }
    if (!ERROR_RECONCILIATION.includes(e.reconciliation)) {
      problems.push(`${e.code}: unknown reconciliation`);
    }
    if (!ERROR_CLIENT_TRANSITIONS.includes(e.client_transition)) {
      problems.push(`${e.code}: unknown client transition`);
    }
    if (!ERROR_DISCLOSURE.includes(e.disclosure)) {
      problems.push(`${e.code}: unknown disclosure policy`);
    }
  }
  return problems;
}

/** The FR-004 product states that must each keep a distinct status+code. */
export const FR004_STATE_CODES: Readonly<Record<string, string>> = {
  validation: 'VALIDATION.FAILED',
  unauthenticated: ErrorCode.AUTH_SESSION_EXPIRED,
  forbidden_non_disclosing_lookup: ErrorCode.RESOURCE_NOT_FOUND,
  conflict_stale_version: ErrorCode.SYNC_CONFLICT,
  rate_limit: ErrorCode.SYNC_QUEUE_FULL,
  unsupported_app_version: ErrorCode.APP_VERSION_UNSUPPORTED,
  profile_disabled: ErrorCode.RELEASE_OPERATION_DISABLED,
  provider_degraded: ErrorCode.PROVIDER_SERVICE_DEGRADED,
  revoked: ErrorCode.AUTH_ACCESS_REVOKED,
  internal_failure: ErrorCode.INTERNAL_ERROR,
};

// ------------------------------------------------- client classification

export type ClientOutcomeKind =
  | 'registered'
  | 'unknown_code'
  | 'unsupported_envelope_version'
  | 'non_json'
  | 'malformed'
  | 'oversized'
  | 'timeout'
  | 'lost_response';

export interface ClientAnswer {
  /** null when no response arrived (timeout / connection loss). */
  readonly status: number | null;
  readonly contentType?: string | null;
  readonly body?: string | null;
  readonly byteLength?: number;
  /** True when the request was sent and may have reached the server. */
  readonly requestMayHaveArrived?: boolean;
}

export interface ClientOutcome {
  readonly kind: ClientOutcomeKind;
  readonly code: string | null;
  readonly client_transition: ErrorClientTransition;
  readonly correlation_id: string | null;
  readonly details: Record<string, unknown> | null;
  /** Never true: no classified failure authorizes deleting an intent. */
  readonly deleteIntent: false;
}

const outcome = (
  kind: ClientOutcomeKind,
  client_transition: ErrorClientTransition,
  extra: Partial<Pick<ClientOutcome, 'code' | 'correlation_id' | 'details'>> = {},
): ClientOutcome => ({
  kind,
  client_transition,
  code: extra.code ?? null,
  correlation_id: extra.correlation_id ?? null,
  details: extra.details ?? null,
  deleteIntent: false,
});

/**
 * FR-005: any answer - including proxy HTML, captive portal, unknown code or
 * envelope version - becomes a typed outcome that keeps its safe details.
 */
export function classifyClientAnswer(
  answer: ClientAnswer,
  maxBytes: number,
): ClientOutcome {
  if (answer.status === null) {
    return answer.requestMayHaveArrived
      ? outcome('lost_response', 'check_result')
      : outcome('timeout', 'retry_later');
  }
  if ((answer.byteLength ?? 0) > maxBytes) {
    return outcome('oversized', 'unavailable');
  }
  if (!/application\/(?:[\w.+-]+\+)?json/i.test(answer.contentType ?? '')) {
    return outcome('non_json', 'unavailable');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(answer.body ?? '');
  } catch {
    return outcome('malformed', 'unavailable');
  }
  const error =
    parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>).error
      : null;
  if (!error || typeof error !== 'object') {
    return outcome('malformed', 'unavailable');
  }
  const e = error as Record<string, unknown>;
  const code = typeof e.code === 'string' ? e.code : null;
  const correlation_id =
    typeof e.correlation_id === 'string' ? e.correlation_id : null;
  const details =
    e.details && typeof e.details === 'object'
      ? (e.details as Record<string, unknown>)
      : null;
  if (
    e.envelope_version !== undefined &&
    e.envelope_version !== ERROR_ENVELOPE_VERSION
  ) {
    return outcome('unsupported_envelope_version', 'unavailable', {
      code,
      correlation_id,
      details,
    });
  }
  const entry = code ? registryEntryFor(code) : null;
  if (!entry || entry.status !== answer.status) {
    return outcome('unknown_code', 'unavailable', {
      code,
      correlation_id,
      details,
    });
  }
  return outcome('registered', entry.client_transition, {
    code: entry.code,
    correlation_id,
    details,
  });
}

// ------------------------------------------------- intent transitions (FR-006)

export type IntentState =
  | 'queued'
  | 'syncing'
  | 'conflict'
  | 'indeterminate'
  | 'attention';

export type IntentNextAction =
  | 'retry_now'
  | 'review_conflict'
  | 'sign_in_again'
  | 'retry_later'
  | 'wait_for_reconciliation'
  | 'update_app'
  | 'contact_support';

export interface IntentTransition {
  readonly state: IntentState;
  readonly next_action: IntentNextAction;
  readonly preserve_work: true;
  /** Never true: HTTP status alone never authorizes deleting an intent. */
  readonly delete_intent: false;
  /** Never true: reaching a limit never reports success. */
  readonly report_success: false;
}

const transition = (
  state: IntentState,
  next_action: IntentNextAction,
): IntentTransition => ({
  state,
  next_action,
  preserve_work: true,
  delete_intent: false,
  report_success: false,
});

const NEXT_ACTION_BY_TRANSITION: Readonly<
  Record<ErrorClientTransition, IntentNextAction>
> = {
  show_field_errors: 'contact_support',
  sign_in_again: 'sign_in_again',
  access_removed: 'contact_support',
  not_available_for_school: 'contact_support',
  update_app: 'update_app',
  provider_wait_and_check_status: 'wait_for_reconciliation',
  review_conflict: 'review_conflict',
  retry_later: 'retry_later',
  check_result: 'wait_for_reconciliation',
  unavailable: 'retry_later',
};

/**
 * The durable queue transition after a failed attempt. Every failure keeps the
 * intent and its work; an exhausted budget moves it to attention, never to a
 * success or a deletion.
 */
export function intentTransitionAfterFailure(
  failure: ClientOutcome,
  attempts: number,
  maxAttempts: number,
): IntentTransition {
  if (failure.client_transition === 'review_conflict') {
    return transition('conflict', 'review_conflict');
  }
  if (
    failure.kind === 'lost_response' ||
    failure.client_transition === 'check_result' ||
    failure.client_transition === 'provider_wait_and_check_status'
  ) {
    return transition('indeterminate', 'wait_for_reconciliation');
  }
  if (failure.client_transition === 'sign_in_again') {
    return transition('attention', 'sign_in_again');
  }
  if (attempts >= maxAttempts) {
    return transition('attention', 'contact_support');
  }
  const action = NEXT_ACTION_BY_TRANSITION[failure.client_transition];
  return action === 'retry_later'
    ? transition('queued', 'retry_later')
    : transition('attention', action);
}

// ------------------------------------------------- side states (FR-007)

export type NativeSideState =
  | 'unauthorized'
  | 'revoked'
  | 'profile_disabled'
  | 'unsupported_app_version'
  | 'provider_degraded';

export interface SideStateScreen {
  readonly state: NativeSideState;
  readonly title_key: string;
  readonly primary_action: string;
}

export const SIDE_STATE_SCREENS: Readonly<
  Record<NativeSideState, SideStateScreen>
> = {
  unauthorized: {
    state: 'unauthorized',
    title_key: 'side_state.unauthorized.title',
    primary_action: 'sign_in',
  },
  revoked: {
    state: 'revoked',
    title_key: 'side_state.revoked.title',
    primary_action: 'access_removed_contact_admin',
  },
  profile_disabled: {
    state: 'profile_disabled',
    title_key: 'side_state.profile_disabled.title',
    primary_action: 'not_available_for_your_school',
  },
  unsupported_app_version: {
    state: 'unsupported_app_version',
    title_key: 'side_state.unsupported_app_version.title',
    primary_action: 'update_the_app',
  },
  provider_degraded: {
    state: 'provider_degraded',
    title_key: 'side_state.provider_degraded.title',
    primary_action: 'wait_and_check_status',
  },
};

const SIDE_STATE_BY_TRANSITION: Partial<
  Record<ErrorClientTransition, NativeSideState>
> = {
  sign_in_again: 'unauthorized',
  access_removed: 'revoked',
  not_available_for_school: 'profile_disabled',
  update_app: 'unsupported_app_version',
  provider_wait_and_check_status: 'provider_degraded',
};

export function sideStateFor(failure: ClientOutcome): NativeSideState | null {
  return SIDE_STATE_BY_TRANSITION[failure.client_transition] ?? null;
}

export interface ReachabilityFacts {
  readonly interfaceOnline: boolean;
  readonly backendAnswered: boolean;
  readonly pushReceived: boolean;
  readonly authenticatedReadConfirmed: boolean;
  readonly providerAccepted: boolean;
  readonly settlementConfirmed: boolean;
}

/** FR-007: interface-online, push and provider acceptance prove nothing. */
export function presentedFacts(facts: ReachabilityFacts): {
  backendReachable: boolean;
  read: boolean;
  settled: boolean;
} {
  return {
    backendReachable: facts.backendAnswered,
    read: facts.authenticatedReadConfirmed,
    settled: facts.settlementConfirmed,
  };
}

// ------------------------------------------------- pre-auth and payment (FR-008)

/** The one identity-opaque pre-auth failure key, known or unknown account. */
export const PRE_AUTH_FAILURE_MESSAGE_KEY = 'error.auth.sign_in_failed';

export function preAuthFailureMessageKey(_accountKnown: boolean): string {
  return PRE_AUTH_FAILURE_MESSAGE_KEY;
}

export type UnknownOutcomeAction = 'check_result' | 'contact_support';

/** FR-008: an unknown provider/payment outcome never offers the effect again. */
export function actionsForUnknownProviderOutcome(): readonly UnknownOutcomeAction[] {
  return ['check_result', 'contact_support'];
}

// ------------------------------------------------- lost response (FR-009)

export interface IntentIdentity {
  readonly intent_id: string;
  readonly idempotency_key: string;
  readonly effect_ids: readonly string[];
  readonly reconciliation_id: string | null;
}

export interface RetryPlan {
  readonly identity: IntentIdentity;
  readonly mode: 'read_status' | 'replay_same_key';
  readonly new_request_key: false;
}

/**
 * After a lost response the same intent, key, effect set and reconciliation
 * identity are kept; a possibly completed effect is resolved by an
 * authenticated status read, never by a new key.
 */
export function retryPlanAfterLostResponse(
  identity: IntentIdentity,
  effectMayBeProviderBacked: boolean,
): RetryPlan {
  return {
    identity: {
      ...identity,
      effect_ids: [...identity.effect_ids],
    },
    mode: effectMayBeProviderBacked ? 'read_status' : 'replay_same_key',
    new_request_key: false,
  };
}

/** True only when [next] keeps every identity field of [previous]. */
export function identityRetained(
  previous: IntentIdentity,
  next: IntentIdentity,
): boolean {
  return (
    previous.intent_id === next.intent_id &&
    previous.idempotency_key === next.idempotency_key &&
    previous.reconciliation_id === next.reconciliation_id &&
    previous.effect_ids.length === next.effect_ids.length &&
    previous.effect_ids.every((id, i) => next.effect_ids[i] === id)
  );
}
