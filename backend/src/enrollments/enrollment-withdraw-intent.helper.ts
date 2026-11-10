import { BadRequestException } from '@nestjs/common';
import type { Request } from 'express';

/**
 * FR-003 / FR-009 (feature-22): a single withdrawal names its decision with the
 * body `intent_id`, and that id is bound to the `Idempotency-Key` header. The
 * header is optional at the transport layer (the global interceptor only keys
 * on it when present), but when it is sent it must carry the same intent id.
 * A mismatch is refused before any row is touched.
 */
export function bindWithdrawIntentToKey(req: Request, intentId: string): void {
  const header =
    req.headers['idempotency-key'] ?? req.headers['x-idempotency-key'];
  const key = Array.isArray(header) ? header[0] : header;
  if (key !== undefined && key.toLowerCase() !== intentId.toLowerCase()) {
    throw new BadRequestException('Idempotency-Key must equal intent_id');
  }
}
