/**
 * BP-ERROR-CONTRACT-001 FR-001/FR-003 - registry-stamped error body.
 *
 * Rollout step 1: the fields below are ADDED beside the existing filter shape
 * (`code`, `message`, `details`, `errors`); nothing the current clients read
 * is renamed or removed. Every failure gains the stable registry binding
 * (`message_key`, `retryable`, `retryability`, `reconciliation`,
 * `client_transition`), the envelope version and a correlation id support can
 * look up, and its message/details pass through redaction.
 */
import { Logger } from '@nestjs/common';
import {
  ERROR_ENVELOPE_VERSION,
  registryEntryFor,
  type ErrorClientTransition,
  type ErrorReconciliation,
  type ErrorRetryability,
} from '../errors/error-contract.registry';
import {
  redactDetails,
  redactSafeMessage,
} from '../errors/error-contract.redaction';

export interface ErrorContractFields {
  readonly envelope_version: number;
  readonly correlation_id: string;
  readonly message_key: string;
  readonly retryable: boolean;
  readonly retryability: ErrorRetryability;
  readonly reconciliation: ErrorReconciliation;
  readonly client_transition: ErrorClientTransition;
  readonly registered: boolean;
}

const logger = new Logger('ErrorContract');
/** Codes already reported, so the alert signal is once per code per instance. */
const reportedUnknownCodes = new Set<string>();
const MAX_REPORTED_CODES = 500;

/** Registry binding for [code]; an unregistered code fails closed. */
export function errorContractFields(
  code: string,
  status: number,
  correlationId: string,
): ErrorContractFields {
  const entry = registryEntryFor(code);
  if (!entry) {
    // Alert source: an unregistered code reaching a client must be zero.
    if (
      !reportedUnknownCodes.has(code) &&
      reportedUnknownCodes.size < MAX_REPORTED_CODES
    ) {
      reportedUnknownCodes.add(code);
      logger.warn(
        `registry_unknown_code code=${code} status=${status} correlation_id=${correlationId}`,
      );
    }
    return {
      envelope_version: ERROR_ENVELOPE_VERSION,
      correlation_id: correlationId,
      message_key: 'error.unregistered',
      retryable: false,
      retryability: 'never',
      reconciliation: 'read_status_by_intent',
      client_transition: 'unavailable',
      registered: false,
    };
  }
  return {
    envelope_version: ERROR_ENVELOPE_VERSION,
    correlation_id: correlationId,
    message_key: entry.message_key,
    retryable:
      entry.retryability === 'with_backoff' ||
      entry.retryability === 'after_retry_after',
    retryability: entry.retryability,
    reconciliation: entry.reconciliation,
    client_transition: entry.client_transition,
    registered: true,
  };
}

/**
 * Message and typed details after redaction (FR-003). A registered code keeps
 * only its allowlisted details. An unregistered code is in report-only mode
 * (rollout step 3): its details pass unchanged so existing clients keep
 * working, and the registry_unknown_code log above is the signal to register
 * it before enforcement.
 */
export function redactedErrorPayload(
  code: string,
  message: string,
  details: Record<string, unknown> | null,
): { message: string; details: Record<string, unknown> | null } {
  const entry = registryEntryFor(code);
  return {
    message: redactSafeMessage(message),
    details: entry ? redactDetails(details, entry) : details,
  };
}
