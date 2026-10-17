/** Exact two-decimal quantities from PostgreSQL DECIMAL(10,2) store columns. */

const STORE_QUANTITY_SCALE = 100n;
const STORE_QUANTITY_PATTERN = /^(-?)(\d+)(?:\.(\d{1,2}))?$/;

export function exactStoreQuantityUnits(value: unknown): bigint | null {
  if (typeof value !== 'string') return null;
  const match = STORE_QUANTITY_PATTERN.exec(value);
  if (!match) return null;
  const whole = BigInt(match[2]);
  const fraction = BigInt((match[3] ?? '').padEnd(2, '0') || '0');
  const units = whole * STORE_QUANTITY_SCALE + fraction;
  return match[1] === '-' ? -units : units;
}

export function isExactStoreQuantity(value: unknown): value is string {
  return exactStoreQuantityUnits(value) !== null;
}

export function compareStoreQuantities(
  left: unknown,
  right: unknown,
): -1 | 0 | 1 | null {
  const leftUnits = exactStoreQuantityUnits(left);
  const rightUnits = exactStoreQuantityUnits(right);
  if (leftUnits === null || rightUnits === null) return null;
  return leftUnits < rightUnits ? -1 : leftUnits > rightUnits ? 1 : 0;
}

export function formatStoreQuantityUnits(units: bigint): string {
  const negative = units < 0n;
  const absolute = negative ? -units : units;
  return `${negative ? '-' : ''}${absolute / STORE_QUANTITY_SCALE}.${(
    absolute % STORE_QUANTITY_SCALE
  ).toString().padStart(2, '0')}`;
}

/** Exact suggested replenishment, or null when the row is not reorderable. */
export function suggestedStoreReorderQuantity(
  currentValue: unknown,
  minimumValue: unknown,
  maximumValue: unknown,
): string | null {
  const current = exactStoreQuantityUnits(currentValue);
  const minimum = exactStoreQuantityUnits(minimumValue);
  const maximum = exactStoreQuantityUnits(maximumValue);
  if (current === null || minimum === null || maximum === null || current > minimum) {
    return null;
  }
  const zero = 0n;
  const toMinimum = minimum - current;
  const toMaximum = maximum - current;
  const suggested = toMinimum > toMaximum ? toMinimum : toMaximum;
  return formatStoreQuantityUnits(suggested > zero ? suggested : zero);
}
