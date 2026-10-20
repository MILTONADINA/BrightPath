import {
  BadRequestException,
  Injectable,
  Param,
  PipeTransform,
} from '@nestjs/common';

const INT32_MAX = 2147483647;

/**
 * A `:version` path parameter: a plain decimal integer in 1..2^31-1, exactly
 * what the published schema (`minimum: 1`, integer) says. `ParseIntPipe` alone
 * accepts 0 and values beyond the database integer range, which would reach
 * Prisma as an out-of-range Int instead of a 400.
 */
@Injectable()
export class PositiveVersionPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value)) {
      throw new BadRequestException('version must be a positive integer');
    }
    const version = Number(value);
    if (version > INT32_MAX) {
      throw new BadRequestException('version must be a positive integer');
    }
    return version;
  }
}

/** `:version` route parameter. */
export const Version = (name = 'version') => Param(name, PositiveVersionPipe);
