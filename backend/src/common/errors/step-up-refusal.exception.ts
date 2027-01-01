import { DomainException } from './domain.exception';
import { ErrorCode } from './error-codes';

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

/**
 * The same mark for the school-capability second-factor refusal. Use it only on
 * an authority question asked before the request's first write.
 */
export function releaseOnStepUp(error: unknown): never {
  if (
    error instanceof DomainException &&
    error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
  )
    Object.assign(error, { provenNoEffect: true });
  throw error;
}
