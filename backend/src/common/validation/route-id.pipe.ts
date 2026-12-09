import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/** ISO-style country lookup keys: exactly two uppercase letters, never coerced. */
@Injectable()
export class CountryCodePipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    if (typeof value !== 'string' || !/^[A-Z]{2}$/.test(value)) {
      throw new BadRequestException(
        'Country id must be a two-letter uppercase code',
      );
    }
    return value;
  }
}

/**
 * Provider references and JSON setting-item keys are opaque, not UUIDs.
 * Preserve their bytes; require 1..255 characters with no control characters.
 */
@Injectable()
export class OpaqueRouteIdPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    if (
      typeof value !== 'string' ||
      value.length < 1 ||
      value.length > 255 ||
      Array.from(value).some((character) => {
        const code = character.charCodeAt(0);
        return code < 32 || (code >= 127 && code <= 159);
      })
    ) {
      throw new BadRequestException(
        'Opaque id must contain 1..255 non-control characters',
      );
    }
    return value;
  }
}
