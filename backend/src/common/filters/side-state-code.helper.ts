import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../errors/error-codes';

/**
 * Feature 41 FR-006 (BP-UX-STATE-MODEL-001): fallback machine code for an
 * HttpException that carries no explicit `code`.
 *
 * Clients discriminate side states by the registered `code`, never by HTTP
 * status alone. An unauthenticated 401 without an explicit code therefore
 * answers the registered AUTH.SESSION.REQUIRED (safe action: sign in, keep the
 * local draft) instead of the generic UNAUTHORIZED, which no client maps.
 * An explicit code an exception already carries (for example MFA_REQUIRED or
 * AUTH.TOKEN.EXPIRED) is preserved by the filter and never reaches here.
 *
 * Deliberately NOT derived from status: AUTH.AUTHORITY.REVOKED (403),
 * PROVIDER.SERVICE.DEGRADED (503) and RECORD.VERSION.CONFLICT (409) are emitted
 * only by the layer that knows the cause, through DomainException. A bare 503
 * stays SERVICE_UNAVAILABLE so it never collapses into provider degradation or
 * release containment. CLIENT.VERSION.UNSUPPORTED is registered but not
 * emitted: forced update stays disabled until an accepted signed app-support
 * policy exists.
 */
const STATUS_FALLBACK_CODE: Readonly<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: ErrorCode.AUTH_SESSION_REQUIRED,
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'PAYLOAD_TOO_LARGE',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'UNPROCESSABLE_ENTITY',
  [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'INTERNAL_SERVER_ERROR',
  [HttpStatus.BAD_GATEWAY]: 'BAD_GATEWAY',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
  [HttpStatus.GATEWAY_TIMEOUT]: 'GATEWAY_TIMEOUT',
};

/** Code for an HttpException that set none of its own. */
export function fallbackCodeForStatus(status: number): string {
  return STATUS_FALLBACK_CODE[status] ?? 'UNKNOWN_ERROR';
}
