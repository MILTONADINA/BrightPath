import { SetMetadata } from '@nestjs/common';

export const SKIP_IDEMPOTENCY_KEY = 'skipIdempotency';

/**
 * Opts one handler out of the global IdempotencyInterceptor. Use it only where
 * the handler performs no durable effect that needs a replay record (for
 * example a fixed refusal), so a keyed request reserves no `idempotency_keys`
 * row and a retry receives the handler's own outcome again.
 */
export const SkipIdempotency = () => SetMetadata(SKIP_IDEMPOTENCY_KEY, true);
