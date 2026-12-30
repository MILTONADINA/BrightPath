import { Prisma } from '@prisma/client';
import { chargeableBalance } from './finance-chargeable-balance.helper';

/**
 * INV-MONEY-043: whether a provider-confirmed fee capture no longer fits the
 * obligation's ONE shared headroom (paid, ledger allocations, credits,
 * waivers AND committed aid). A capture that does not fit must be quarantined
 * as unlinked captured cash by the settlement decision, never applied: the
 * deferred database headroom trigger would otherwise refuse the callback at
 * COMMIT, leaving the capture pending at the provider side of the ledger.
 * A missing amount or school fails closed (does not fit).
 */
export async function feeCaptureExceedsSharedHeadroom(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    invoiceId: string;
    organizationId: string | null;
    totalAmount: Prisma.Decimal.Value;
    amountPaid: Prisma.Decimal.Value;
    captureAmount: Prisma.Decimal.Value | null | undefined;
  },
): Promise<boolean> {
  if (args.captureAmount === null || args.captureAmount === undefined) {
    return true;
  }
  const headroom = await chargeableBalance(tx, {
    tenantId: args.tenantId,
    invoiceId: args.invoiceId,
    organizationId: args.organizationId,
    totalAmount: args.totalAmount,
    amountPaid: args.amountPaid,
  });
  return new Prisma.Decimal(args.captureAmount).greaterThan(headroom);
}
