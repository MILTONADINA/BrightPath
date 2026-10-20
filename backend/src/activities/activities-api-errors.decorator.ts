import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

interface ActivityErrorDocs {
  /** The route validates a body, query or path value. */
  validation?: boolean;
  /** The route can answer 404 for a missing or out-of-scope record. */
  notFound?: string;
  /** The route can answer 409 for a state conflict. */
  conflict?: string;
}

/**
 * OpenAPI error responses for the activities routes. Every route resolves the
 * caller's school scope, which answers 403 when no role row authorises it, so
 * 401 and 403 are always documented; the rest are opt-in per route.
 */
export function ApiActivityErrors(docs: ActivityErrorDocs = {}) {
  return applyDecorators(
    ...(docs.validation
      ? [ApiResponse({ status: 400, description: 'Validation failed' })]
      : []),
    ApiResponse({ status: 401, description: 'Unauthorized' }),
    ApiResponse({
      status: 403,
      description: 'No role row authorizes this school scope',
    }),
    ...(docs.notFound
      ? [ApiResponse({ status: 404, description: docs.notFound })]
      : []),
    ...(docs.conflict
      ? [ApiResponse({ status: 409, description: docs.conflict })]
      : []),
  );
}
