import { TransportErrorResponseDto } from './dto/transport-error-response.dto';
import { applyDecorators } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { TransportForbiddenResponse } from './transport-conflict-response.swagger';

/** The 429 the global throttler (and a handler's own @Throttle) answers once a caller exceeds its limit. */
export const TransportTooManyRequestsResponse = () =>
  ApiTooManyRequestsResponse({
    type: TransportErrorResponseDto,
    description: 'Rate limit exceeded; retry after the interval in Retry-After',
  });

/** Bearer auth plus the 401 every guarded transport handler answers for a missing, expired or invalid token, and the 429 the throttler can answer. */
export const TransportBearerAuth = () =>
  applyDecorators(
    TransportTooManyRequestsResponse(),
    ApiBearerAuth('supabase-jwt'),
    ApiUnauthorizedResponse({
      type: TransportErrorResponseDto,
      description:
        'Missing, expired or invalid bearer token; Authenticated actor required',
    }),
  );

/**
 * Class decorator for a transport controller whose every handler calls
 * `requireTenantId`: the Transport tag, bearer auth with its 401, and the 403
 * each handler answers when the caller carries no tenant.
 */
export const TransportTenantScopedApi = () =>
  applyDecorators(
    ApiTags('Transport'),
    TransportBearerAuth(),
    TransportForbiddenResponse('tenant_required'),
  );
