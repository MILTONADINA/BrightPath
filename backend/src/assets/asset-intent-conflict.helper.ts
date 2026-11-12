import { ConflictException } from '@nestjs/common';

/**
 * The same intent_id carrying a different request body. The code is the one the
 * shared IdempotencyInterceptor emits for a reused key, so clients handle both
 * the header contract and the body intent the same way.
 */
export function intentReusedWithDifferentRequest(
  operation: string,
): ConflictException {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: `This intent is already bound to a different ${operation}.`,
  });
}
