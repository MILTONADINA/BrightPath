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
