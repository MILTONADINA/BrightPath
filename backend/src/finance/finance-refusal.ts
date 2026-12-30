import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * INV-AUTHZ-048 extended to the finance modules: a 403 never answers the
 * unregistered `FORBIDDEN` status fallback. It carries the registered
 * OPERATION.NOT_PERMITTED (403) that RolesGuard and capability guards answer.
 * Same status and message as before, no details, so it reveals nothing about
 * any record.
 */
export function financeForbidden(message: string): ForbiddenException {
  return new ForbiddenException({
    statusCode: 403,
    error: 'Forbidden',
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message,
  });
}
