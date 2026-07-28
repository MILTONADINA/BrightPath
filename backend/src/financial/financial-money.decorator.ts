import { applyDecorators } from '@nestjs/common';
import { IsNumber, Max, Min } from 'class-validator';

const MONEY_MAX = 10_000_000;

/**
 * Reject sub-cent input instead of silently rounding it to a different charge.
 *
 * Kept as a composite decorator so the already-at-cap financial controllers
 * do not gain four physical lines for every monetary DTO property.
 */
export function IsPositiveMoney(): PropertyDecorator {
  return applyDecorators(
    IsNumber({ maxDecimalPlaces: 2 }),
    Min(0.01),
    Max(MONEY_MAX),
  );
}

export function IsNonNegativeMoney(): PropertyDecorator {
  return applyDecorators(
    IsNumber({ maxDecimalPlaces: 2 }),
    Min(0),
    Max(MONEY_MAX),
  );
}
