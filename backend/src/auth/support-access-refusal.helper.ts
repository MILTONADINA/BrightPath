/**
 * INV-AUTHZ-351 (feature 05 FR-017, O-05-2): support access is absent from
 * release 1. Starting it is impossible (the controllers are not registered);
 * a session row written any other way is refused here, never honoured.
 */
import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';

export function supportAccessRefused(): ForbiddenException {
  return new ForbiddenException({
    statusCode: 403,
    error: 'Forbidden',
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message: 'Support access is not available in this release.',
  });
}
