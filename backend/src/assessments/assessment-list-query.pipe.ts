import { Injectable, PipeTransform } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

const MAX_LENGTH = 200;

/** Bounds one optional scalar query key of GET /assessments at the boundary. */
@Injectable()
export class AssessmentListQueryPipe implements PipeTransform<
  unknown,
  string | undefined
> {
  transform(value: unknown): string | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== 'string' || value.length > MAX_LENGTH) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Expected one value of at most 200 characters',
      );
    }
    return value;
  }
}
