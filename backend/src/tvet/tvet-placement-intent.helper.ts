import { ConflictException } from '@nestjs/common';

/**
 * A stored row found by intent_id is returned as the replay only when the
 * retried request carries the same body. The same intent with a different body
 * is the platform conflict (the shared IdempotencyInterceptor's code), never a
 * silent replay of the original decision.
 */
export function replayOrIntentConflict<T>(stored: T, sameBody: boolean): T {
  if (sameBody) return stored;
  throw new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message:
      'This intent is already bound to a different request; use a new intent_id.',
  });
}
