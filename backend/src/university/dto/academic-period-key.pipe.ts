import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';

/** A period key as the write accepts it: a non-empty string of at most 64. */
@Injectable()
export class AcademicPeriodKeyPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (typeof value !== 'string' || !value.trim() || value.length > 64) {
      throw new BadRequestException('Invalid academic period key');
    }
    return value;
  }
}
