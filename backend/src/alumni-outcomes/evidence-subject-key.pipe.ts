import { PipeTransform } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** One evidence subject key: non-empty, at most 200 characters, no controls. */
export class EvidenceSubjectKeyPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    if (
      typeof value !== 'string' ||
      value.length === 0 ||
      value.length > 200 ||
      /[\u0000-\u001f\u007f]/.test(value)
    )
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'The subject key is not valid.',
      );
    return value;
  }
}
