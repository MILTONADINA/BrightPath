import { ForbiddenException, HttpException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { RetrievalDenial } from '../common/graph-api-cohort-export-policy-helper';

/** Each denial class has one typed outcome; the reason stays server-side. */
export function retrievalDeniedError(reason: RetrievalDenial): HttpException {
  switch (reason) {
    case 'REVOKED':
      return new DomainException(
        ErrorCode.EXPORT_REVOKED,
        'Access to this export has been removed.',
      );
    case 'EXPIRED':
      return new DomainException(
        ErrorCode.EXPORT_EXPIRED,
        'This export is no longer available.',
      );
    case 'RECIPIENT':
      return new DomainException(
        ErrorCode.EXPORT_RECIPIENT_MISMATCH,
        'This export is not available to this recipient.',
      );
    default:
      return new ForbiddenException(
        'This export is not available for retrieval',
      );
  }
}
