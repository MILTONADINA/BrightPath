import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';

/** A published subject key: non-blank and no longer than its column. */
@Injectable()
export class SubjectKeyPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!value.trim() || value.length > 200)
      throw new BadRequestException({
        code: ErrorCode.VALIDATION_FIELD_INVALID,
      });
    return value;
  }
}
