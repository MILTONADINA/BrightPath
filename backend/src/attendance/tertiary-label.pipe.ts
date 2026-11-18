import { Injectable, PipeTransform } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TERTIARY_LABEL_PATTERN } from './dto/tertiary-activation-evidence.dto';

/** Validates a path label (capture method, operation, provider) for feature 86. */
@Injectable()
export class TertiaryLabelPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    if (typeof value !== 'string' || !TERTIARY_LABEL_PATTERN.test(value)) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Expected a lower-case label of 2 to 100 characters',
      );
    }
    return value;
  }
}
