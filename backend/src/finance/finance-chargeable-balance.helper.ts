import { Prisma } from '@prisma/client';
import { computeObligationHeadroom } from '../finance-collection/ledger/ledger-headroom.helper';

/** The invoice facts a provider charge balance is derived from. */
export interface ChargeableInvoice {
  tenantId: string;
  invoiceId: string;
  /** invoices.organization_id, or the owning student's school when null. */
  organizationId: string | null | undefined;
  totalAmount: Prisma.Decimal.Value | null;
  amountPaid: Prisma.Decimal.Value | null;
}

/**
 * B65 sweep (INV-MONEY-043): the most a provider may charge against an invoice
 * is the ONE shared obligation headroom (total - recorded paid - net ledger
 * allocations - credits - waivers - committed aid), floored at zero. The
 * caller reads it inside its own transaction (under the tenant finance writer
 * lock when it reserves), so a charge can never exceed what the payer still
 * owes after aid. An obligation with no school fails closed (zero).
 */
export async function chargeableBalance(
  tx: Prisma.TransactionClient,
  invoice: ChargeableInvoice,
): Promise<Prisma.Decimal> {
  if (!invoice.organizationId) return new Prisma.Decimal(0);
  const shared = await computeObligationHeadroom(tx, {
    tenantId: invoice.tenantId,
    organizationId: invoice.organizationId,
    obligationId: invoice.invoiceId,
    total: invoice.totalAmount ?? 0,
    amountPaid: invoice.amountPaid,
  });
  return Prisma.Decimal.max(shared.headroom, 0);
}
