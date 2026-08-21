/**
 * The plan card claimed "(save 15%)" beside every annual price. It was a string
 * literal: nothing compared the annual price with twelve monthly ones, so the
 * line was printed unchanged for a plan priced at NO discount, and for a plan
 * whose annual price was DEARER than paying monthly.
 */
export function annualSaving(
  monthlyPrice: number | null | undefined,
  annualPrice: number | null | undefined,
): number | null {
  const monthly = Number(monthlyPrice);
  const annual = Number(annualPrice);
  if (!Number.isFinite(monthly) || !Number.isFinite(annual)) return null;
  const twelveMonths = monthly * 12;
  if (twelveMonths <= 0 || annual <= 0) return null;
  const percent = Math.round((1 - annual / twelveMonths) * 100);
  // Only a REAL saving is announced. Zero or negative says nothing rather than
  // dressing a price rise as a discount.
  return percent > 0 ? percent : null;
}
