import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';

/** Column length of `payer_text` on the three ledger fact tables. */
export const PAYER_TEXT_MAX_LENGTH = 120;

/**
 * PAYER-TEXT-1 (feature 19): the payer as written on the receipt. Trimmed,
 * bounded, no control characters. It identifies nobody and decides nothing.
 */
export function PayerText() {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim() : value,
    ),
    IsString(),
    Length(1, PAYER_TEXT_MAX_LENGTH),
    Matches(/^\P{Cc}+$/u),
  );
}
