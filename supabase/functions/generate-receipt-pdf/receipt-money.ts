import {
  canonicalDecimalMoney,
  type DecimalMoneyString,
} from "../_shared/exact-money.ts";

/** Format an exact Decimal receipt value without converting through IEEE-754. */
export function formatReceiptMoney(
  value: DecimalMoneyString,
): string | null {
  const canonical = canonicalDecimalMoney(value);
  if (!canonical) return null;
  const [whole, fraction] = canonical.split(".");
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${fraction}`;
}
