import { ConflictException } from '@nestjs/common';

/**
 * A retryable 409 thrown ONLY when the endpoint's transaction is known to have
 * rolled back with nothing committed (for example, every Serializable attempt
 * aborted on a serialization failure before any write became durable).
 *
 * IdempotencyInterceptor releases the key reservation on this marker so the
 * same Idempotency-Key can execute again. Every other handler error keeps the
 * INDETERMINATE promotion: a generic throw cannot prove that nothing committed.
 */
export class ProvenNoEffectConflict extends ConflictException {
  readonly provenNoEffect = true as const;

  constructor(code: string, message: string) {
    super({ code, message });
  }
}

/**
 * Any error that carries the proven-no-effect marker. An error may carry it ONLY when it is
 * raised inside the transaction that owns the effect, before that transaction commits (the
 * whole transaction rolls back). A refusal raised after a commit must never carry it.
 */
export function isProvenNoEffect(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { provenNoEffect?: unknown }).provenNoEffect === true
  );
}
