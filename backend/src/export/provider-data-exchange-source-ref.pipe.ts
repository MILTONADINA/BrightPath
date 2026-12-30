import { BadRequestException, type PipeTransform } from '@nestjs/common';

/** A source reference in a path: the same bound the staging DTO applies. */
export class ExchangeSourceRefPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!/\S/.test(value) || value.length > 128)
      throw new BadRequestException('Invalid source reference');
    return value;
  }
}
