/** Add UTC calendar months without allowing end-of-month dates to skip a month. */
export function addUtcMonthsClamped(source: Date, months: number): Date {
  const result = new Date(source);
  const intendedDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(intendedDay, lastDay));
  return result;
}
