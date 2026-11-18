import { BadRequestException, applyDecorators } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOkResponse,
  ApiResponse,
} from '@nestjs/swagger';

/**
 * Shared HTTP contract for feature 62 FR-016..FR-019 routes: the required
 * Idempotency-Key header (replayed by the global IdempotencyInterceptor, bound
 * to the actor and request fingerprint) plus the documented responses.
 */

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;

export function requireTertiaryIdempotencyKey(
  value: string | undefined,
): string {
  if (typeof value !== 'string' || !IDEMPOTENCY_KEY.test(value))
    throw new BadRequestException('A valid Idempotency-Key header is required');
  return value;
}

type ErrorStatus = 400 | 403 | 404 | 409 | 422 | 503;

const ERROR_DESCRIPTIONS: Record<ErrorStatus, string> = {
  400: 'Invalid body, query or Idempotency-Key header',
  403: 'The capability or office fact is not held (deny by default)',
  404: 'Not found in the caller’s school scope, or the operation is disabled',
  409: 'TERTIARY.VERSION.CONFLICT or TERTIARY.INTENT.CONFLICT',
  422: 'Refused by the structure, office or checklist rule',
  503: 'Release authority unavailable',
};

function errorResponses(statuses: ErrorStatus[]) {
  return statuses.map((status) =>
    ApiResponse({ status, description: ERROR_DESCRIPTIONS[status] }),
  );
}

/** Mutation route: Idempotency-Key header, 200/201 response and error statuses. */
export function ApiTertiaryMutationSuccess(
  type: new (...args: never[]) => unknown,
  description: string,
  ...statuses: ErrorStatus[]
) {
  return applyDecorators(
    ApiBearerAuth('supabase-jwt'),
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description:
        'Client-generated key, 8-128 letters, digits, "_" or "-". A retry with the same key and body replays the first response.',
    }),
    ApiOkResponse({ type, description }),
    ApiResponse({ status: 201, type, description }),
    ...errorResponses([400, 403, 404, ...statuses]),
  );
}

/** Read route: 200 response type and error statuses. */
export function ApiTertiaryReadOk(
  type: new (...args: never[]) => unknown,
  description: string,
  ...statuses: ErrorStatus[]
) {
  return applyDecorators(
    ApiBearerAuth('supabase-jwt'),
    ApiOkResponse({ type, description }),
    ...errorResponses([400, 403, 404, ...statuses]),
  );
}
