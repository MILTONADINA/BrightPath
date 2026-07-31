import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { creditInvoice } from './credit-invoice';

/** Require the atomic invoice credit to land; a null result is never success. */
export async function creditRequired(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
  amount: Prisma.Decimal | number | string | null | undefined,
): Promise<string> {
  const status = await creditInvoice(tx, tenantId, invoiceId, amount);
  if (status === null) {
    throw new BadRequestException('Invoice is terminal or unavailable');
  }
  return status;
}
