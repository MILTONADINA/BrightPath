import { DomainException } from './domain.exception';
import { type ErrorCode } from './error-codes';

/**
 * A second-factor refusal raised before the request's first write. It carries
 * the proven-no-effect marker, so IdempotencyInterceptor releases the key and
 * the same intent runs after the step-up. Never throw it after a write.
 */
export class StepUpRefusal extends DomainException {
  readonly provenNoEffect = true as const;

  constructor(
    code: ErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(code, message, details);
  }
}
