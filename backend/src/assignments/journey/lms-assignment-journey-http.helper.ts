import type { Response } from 'express';
import { LMS_JOURNEY_NO_STORE_HEADERS } from './lms-assignment-journey.operations';

/** Header names of the durable idempotency contract (SECURITY_SPEC 1.5). */
export function idempotencyHeader(
  headers: Record<string, unknown>,
): string | undefined {
  const value = headers['idempotency-key'] ?? headers['x-idempotency-key'];
  return typeof value === 'string' ? value : undefined;
}

/** FR-015: no journey response is stored by an intermediary. */
export function noStore(res: Response): void {
  for (const [name, value] of Object.entries(LMS_JOURNEY_NO_STORE_HEADERS)) {
    res.setHeader(name, value);
  }
}

/** New effect answers 201; an intent replay answers 200 with the same body. */
export function replayAware<T>(
  res: Response,
  outcome: { replayed: boolean; body: T },
): T {
  noStore(res);
  res.status(outcome.replayed ? 200 : 201);
  return outcome.body;
}
