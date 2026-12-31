import type { Prisma } from '@prisma/client';
import { toMinorUnits } from '../finance-adjustments/finance-adjustments-money.helper';
import { DomainException } from '../common/errors/domain.exception';

/**
 * A stored amount as minor units of its currency, by the finance ledger's table.
 * Null when the currency is unlisted or the amount does not fit its minor unit:
 * the caller refuses, no scale is guessed.
 */
export function ledgerMinorOrNull(
  amount: Prisma.Decimal,
  currency: string,
): bigint | null {
  try {
    return toMinorUnits(amount.toFixed(), currency);
  } catch (error) {
    if (error instanceof DomainException) return null;
    throw error;
  }
}
