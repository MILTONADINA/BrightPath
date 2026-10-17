import { ConflictException } from '@nestjs/common';
import { TERMINAL_CREDIT_STATUSES } from '../finance/invoice-status';

interface MpesaSettlementInvoice {
  id: string;
  status: string;
  currency: string | null;
}

/** Keep terminal-state and currency checks ahead of any invoice credit. */
export function assertMpesaInvoiceCanSettle(
  invoice: MpesaSettlementInvoice | null,
  paymentCurrency: string | null,
  invoiceId: string,
): asserts invoice is MpesaSettlementInvoice {
  const terminal =
    !!invoice?.status &&
    TERMINAL_CREDIT_STATUSES.includes(String(invoice.status).toLowerCase());
  if (!invoice || terminal) {
    throw new ConflictException(
      `Invoice ${invoiceId} cannot receive the completed M-Pesa payment`,
    );
  }
  const paidIn = (paymentCurrency ?? 'KES').toUpperCase();
  const invoicedIn = (invoice.currency ?? 'KES').toUpperCase();
  if (paidIn !== invoicedIn) {
    throw new ConflictException(
      `M-Pesa payment currency ${paidIn} does not match invoice currency ${invoicedIn}`,
    );
  }
}
