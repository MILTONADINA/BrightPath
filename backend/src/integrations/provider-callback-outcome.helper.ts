/**
 * Feature 55 - callback outcome signalling and the fixed error responses.
 *
 * Every verification failure becomes the same PROVIDER.CALLBACK.REJECTED; the
 * internal reason goes only to the redacted log line (no body, signature,
 * headers or IP) and the bounded signal catalogue.
 */
import type { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ProductionSignalService } from '../audit/production-signal.service';

const SIGNAL_OPERATIONS = new Set([
  'resend.email.delivery-status',
  'fixture.payment.settlement',
]);

/** Bounded signal label: catalogue operations by name, anything else 'other'. */
export function signalOperation(op: string): string {
  return SIGNAL_OPERATIONS.has(op) ? op : 'other';
}

export function callbackDisabled(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'Operation is not enabled',
  );
}

export function callbackUnavailable(
  signals: ProductionSignalService,
  operation: string,
): DomainException {
  signals.record('provider_callback_total', {
    operation: signalOperation(operation),
    outcome: 'unavailable',
  });
  return new DomainException(
    ErrorCode.PROVIDER_CALLBACK_UNAVAILABLE,
    'Callback not accepted; retry later',
  );
}

/** Log + count a rejection and return the single non-revealing error. */
export function callbackRejected(
  logger: Logger,
  signals: ProductionSignalService,
  operation: string,
  reason: string,
): DomainException {
  const label = signalOperation(operation);
  logger.warn(
    JSON.stringify({
      event: 'provider.callback.rejected',
      operation: label,
      reason,
    }),
  );
  signals.record('provider_callback_total', {
    operation: label,
    outcome: 'rejected',
  });
  signals.record('auth_denial_total', { surface: 'callback' });
  if (reason === 'signature') {
    signals.record('provider_callback_body_mutation_suspected_total', {
      operation: label,
    });
  }
  return new DomainException(
    ErrorCode.PROVIDER_CALLBACK_REJECTED,
    'Callback rejected',
  );
}

export function callbackAcknowledged(
  signals: ProductionSignalService,
  operation: string,
  outcome: 'received' | 'duplicate' | 'conflict',
  startedAtMs: number,
): void {
  const label = signalOperation(operation);
  signals.record('provider_callback_total', { operation: label, outcome });
  signals.record(
    'provider_callback_ack_latency',
    { operation: label },
    Math.max(0, Date.now() - startedAtMs),
  );
}
