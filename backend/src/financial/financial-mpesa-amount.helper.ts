import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Daraja whole-KES amount guard extracted verbatim from
 * FinancialMpesaService.initiateMpesaPayment; it runs at the same point, before
 * the charge is anchored to the invoice.
 */
export function darajaWholeKesAmount(requestedAmount: Prisma.Decimal): number {
  // Daraja STK Push only accepts whole-unit amounts; reject non-integers
  // (rounding would push a different value than we persist).
  if (!requestedAmount.isInteger()) {
    throw new BadRequestException(
      `M-Pesa amount must be a whole number. Received: ${requestedAmount.toString()}`,
    );
  }
  if (
    !requestedAmount.greaterThan(0) ||
    requestedAmount.greaterThan(10_000_000)
  ) {
    throw new BadRequestException(
      'M-Pesa amount must be between 1 and 10000000 whole KES',
    );
  }
  // justified: Daraja's provider-native amount is a bounded whole-KES safe
  // integer only after the exact Decimal transport value passes this guard.
  const darajaWholeKes = requestedAmount.toNumber(); // justified: exact bounded whole-KES provider unit.
  return darajaWholeKes;
}
