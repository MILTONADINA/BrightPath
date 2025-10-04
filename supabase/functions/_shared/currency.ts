/**
 * Currency Utilities - Integer Minor Units
 * Prevents floating-point precision errors in financial calculations
 */

/**
 * Convert decimal currency to integer minor units (cents)
 * @param amount Decimal amount (e.g., 10.50)
 * @param decimals Number of decimal places (default: 2 for most currencies)
 * @returns Integer minor units (e.g., 1050)
 */
export function toMinorUnits(amount: number, decimals = 2): number {
  const multiplier = Math.pow(10, decimals);
  return Math.round(amount * multiplier);
}

/**
 * Convert integer minor units to decimal currency
 * @param minorUnits Integer minor units (e.g., 1050)
 * @param decimals Number of decimal places (default: 2)
 * @returns Decimal amount (e.g., 10.50)
 */
export function fromMinorUnits(minorUnits: number, decimals = 2): number {
  const divisor = Math.pow(10, decimals);
  return minorUnits / divisor;
}

/**
 * Add two currency amounts in minor units
 */
export function addMinorUnits(a: number, b: number): number {
  return a + b;
}

/**
 * Subtract two currency amounts in minor units
 */
export function subtractMinorUnits(a: number, b: number): number {
  return a - b;
}

/**
 * Validate amount is positive integer
 */
export function isValidMinorUnits(amount: number): boolean {
  return Number.isInteger(amount) && amount >= 0;
}

/**
 * Format minor units for display
 * @param minorUnits Integer amount
 * @param currency Currency code (e.g., 'KES', 'USD')
 * @param decimals Decimal places
 * @returns Formatted string (e.g., "KES 10.50")
 */
export function formatCurrency(
  minorUnits: number,
  currency: string,
  decimals = 2
): string {
  const amount = fromMinorUnits(minorUnits, decimals);
  return `${currency} ${amount.toFixed(decimals)}`;
}
