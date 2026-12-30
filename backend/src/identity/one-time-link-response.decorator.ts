import { applyDecorators, Header } from '@nestjs/common';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';

/**
 * INV-SEC-218: a route whose 201 body carries a one-time invitation link. The
 * link is never cacheable (`no-store`) and the response never enters the shared
 * `idempotency_keys` cache, which would store the token and replay it. Replay
 * safety is the issue helper's own intent digest, which answers a repeat with
 * `link_shown: false` and no link.
 */
export const OneTimeLinkResponse = () =>
  applyDecorators(Header('Cache-Control', 'no-store'), SkipIdempotency());
