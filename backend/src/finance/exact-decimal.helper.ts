import { Prisma } from '@prisma/client';

/** Convert database numeric values without accepting arbitrary object stringification. */
export function decimalFromUnknown(value: unknown): Prisma.Decimal {
  if (value instanceof Prisma.Decimal) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    return new Prisma.Decimal(value);
  }
  if (typeof value === 'bigint') {
    return new Prisma.Decimal(value.toString());
  }
  return new Prisma.Decimal(0);
}

/** Parse a 2dp money value into exact integer minor units. */
export function minorUnitsFromMoney(value: unknown): bigint | null {
  if (
    !(value instanceof Prisma.Decimal) &&
    typeof value !== 'string' &&
    typeof value !== 'number' &&
    typeof value !== 'bigint'
  ) {
    return null;
  }
  if (typeof value === 'string' && value.trim() === '') return null;
  if (typeof value === 'number' && !Number.isFinite(value)) return null;
  try {
    const decimal =
      value instanceof Prisma.Decimal
        ? value
        : new Prisma.Decimal(
            typeof value === 'bigint' ? value.toString() : value,
          );
    const minorUnits = decimal.times(100);
    if (!decimal.isFinite() || !minorUnits.isInteger()) return null;
    return BigInt(minorUnits.toFixed(0));
  } catch {
    return null;
  }
}

/** Serialize exact integer minor units without crossing an IEEE-number boundary. */
export function fixedMoneyFromMinorUnits(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const major = absolute / 100n;
  const minor = (absolute % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${major}.${minor}`;
}
