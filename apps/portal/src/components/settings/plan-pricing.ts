/**
 * The plan card claimed "(save 15%)" beside every annual price. It was a string
 * literal: nothing compared the annual price with twelve monthly ones, so the
 * line was printed unchanged for a plan priced at NO discount, and for a plan
 * whose annual price was DEARER than paying monthly.
 */
import {
  compareExactMoney,
  exactMoneyRatioPercent,
  multiplyExactMoneyByInteger,
  subtractExactMoney,
} from '@/lib/exact-money';

export function annualSaving(
  monthlyPrice: unknown,
  annualPrice: unknown,
): number | null {
  const twelveMonths = multiplyExactMoneyByInteger(monthlyPrice, 12);
  const saving = subtractExactMoney(twelveMonths, annualPrice);
  if (
    compareExactMoney(twelveMonths, '0.00') !== 1 ||
    compareExactMoney(annualPrice, '0.00') !== 1
  ) return null;
  const percentage = exactMoneyRatioPercent(saving, twelveMonths);
  if (percentage === null) return null;
  const percent = Math.round(percentage);
  // Only a REAL saving is announced. Zero or negative says nothing rather than
  // dressing a price rise as a discount.
  return percent > 0 ? percent : null;
}
