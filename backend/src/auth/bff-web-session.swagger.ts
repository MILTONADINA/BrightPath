import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { BffSessionStatusDto } from './dto/bff-web-session.dto';

/** Client-error statuses a web-session route can answer (ADR-005). */
export type BffSessionErrorStatus = 400 | 401 | 403 | 429 | 503;

/**
 * OpenAPI security scheme for the BFF session cookie (ADR-005). Declared once in
 * the document (app-setup.ts) and referenced by every route that needs a session.
 */
export const BFF_SESSION_SECURITY = 'bff-session';

const DESCRIPTIONS: Record<BffSessionErrorStatus, string> = {
  400: 'Malformed request body.',
  401: 'No live portal session, or the supplied credentials were rejected.',
  403: 'Browser proof denied: origin, fetch metadata, CSRF or Bearer mixing.',
  429: 'Rate limit exceeded for this client.',
  503: 'Identity provider unavailable; generic, identity-opaque.',
};

const DECORATORS = {
  400: (description: string) => ApiBadRequestResponse({ description }),
  401: (description: string) => ApiUnauthorizedResponse({ description }),
  403: (description: string) => ApiForbiddenResponse({ description }),
  429: (description: string) => ApiTooManyRequestsResponse({ description }),
  503: (description: string) => ApiServiceUnavailableResponse({ description }),
} satisfies Record<
  BffSessionErrorStatus,
  (description: string) => MethodDecorator
>;

/**
 * Documents the client-error responses of one web-session route. Only the
 * statuses that route can actually produce are listed; the 404 answer exists
 * solely while the route is unregistered (switch off), so it is not part of
 * the contract of a registered route.
 */
export function BffSessionApiErrors(...statuses: BffSessionErrorStatus[]) {
  return applyDecorators(
    ...statuses.map((status) => DECORATORS[status](DESCRIPTIONS[status])),
  );
}

/**
 * A cookie-authenticated web-session route: security scheme, summary, and
 * either the session-status body or (for logout) 204 with `noContent`.
 */
export function BffSessionRouteDoc(summary: string, noContent?: string) {
  return applyDecorators(
    ApiCookieAuth(BFF_SESSION_SECURITY),
    ApiOperation({ summary }),
    noContent
      ? ApiNoContentResponse({ description: noContent })
      : ApiOkResponse({ type: BffSessionStatusDto }),
  );
}
