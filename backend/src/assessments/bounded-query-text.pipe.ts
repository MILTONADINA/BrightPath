import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

const MAX_LENGTH = 300;

/**
 * An optional free-text query key: one string of at most 300 characters, or
 * absent. A repeated or oversized key is refused at the boundary (G3.6).
 */
@Injectable()
export class BoundedQueryTextPipe implements PipeTransform {
  transform(value: unknown): string | undefined {
    if (value === undefined) return undefined;
    if (typeof value === 'string' && value.length <= MAX_LENGTH) return value;
    throw new BadRequestException('Query value is not valid');
  }
}
