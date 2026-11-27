import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiServiceUnavailableResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

export type WebCeremonyErrorStatus = 400 | 401 | 403 | 404 | 409 | 429 | 503;

const DESCRIPTIONS: Record<WebCeremonyErrorStatus, string> = {
  400: 'Malformed body, unknown field, or an invalid/expired/used link (AUTH.CEREMONY.LINK_INVALID).',
  401: 'No live portal session, attempt invalid, or the code could not be verified.',
  403: 'Browser proof denied, session creation refused, binding mismatch or elevation required.',
  404: 'RELEASE.OPERATION.DISABLED: the ceremony is not enabled.',
  409: 'The referenced factor is not pending, or the factor limit is reached.',
  429: 'Rate limit or verification budget exceeded (generic, no account hint).',
  503: 'Ceremony storage or provider adapter unavailable (AUTH.CEREMONY.UNAVAILABLE).',
};

const DECORATORS: Record<
  WebCeremonyErrorStatus,
  (description: string) => MethodDecorator & ClassDecorator
> = {
  400: (description) => ApiBadRequestResponse({ description }),
  401: (description) => ApiUnauthorizedResponse({ description }),
  403: (description) => ApiForbiddenResponse({ description }),
  404: (description) => ApiNotFoundResponse({ description }),
  409: (description) => ApiConflictResponse({ description }),
  429: (description) => ApiTooManyRequestsResponse({ description }),
  503: (description) => ApiServiceUnavailableResponse({ description }),
};

/** Documents only the statuses a ceremony route can actually produce. */
export function WebCeremonyApiErrors(...statuses: WebCeremonyErrorStatus[]) {
  return applyDecorators(
    ...statuses.map((status) => DECORATORS[status](DESCRIPTIONS[status])),
  );
}

/** Shared per-route budget on the PostgresThrottlerStorage `long` tier. */
export const CEREMONY_THROTTLE = { long: { ttl: 60000, limit: 10 } } as const;
