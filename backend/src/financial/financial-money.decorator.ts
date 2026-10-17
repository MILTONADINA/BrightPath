import { IsExactMoney } from '../common/exact-money.decorator';

const MONEY_MAX = 10_000_000;

/**
 * Reject sub-cent input instead of silently rounding it to a different charge.
 *
 * Kept as a composite decorator so the already-at-cap financial controllers
 * do not gain four physical lines for every monetary DTO property.
 */
export function IsPositiveMoney(): PropertyDecorator {
  return IsExactMoney({ min: '0.01', max: String(MONEY_MAX) });
}

export function IsNonNegativeMoney(): PropertyDecorator {
  return IsExactMoney({ min: '0', max: String(MONEY_MAX) });
}
