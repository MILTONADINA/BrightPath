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
