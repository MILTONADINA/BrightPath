/**
 * Feature 93 H-1..H-4 (PROVISIONAL): a held platform payment never moves by
 * itself. This is the rule only. No route or store offers an exit until a
 * durable draft and decision record exists (H-5).
 */
import type { PlatformPaymentExpected } from './platform-payment-contract';
import { refuse } from './platform-payment-helper';

export interface HeldPaymentFacts {
  tenantId: string;
  currency: PlatformPaymentExpected['currency'];
  /** Exact minor units, as text. */
  amountMinor: string;
  held: boolean;
}

export interface OpenInvoiceFacts {
  id: string;
  tenantId: string;
  currency: PlatformPaymentExpected['currency'];
  outstandingMinor: string;
  open: boolean;
}

export type HeldExitDraft = { draftedBy: string; reason: string } & (
  { exit: 'apply'; invoiceId: string } | { exit: 'return_owed' }
);

export function assertHeldExit(
  payment: HeldPaymentFacts,
  draft: HeldExitDraft,
  approvedBy: string,
  invoice?: OpenInvoiceFacts,
): void {
  const approved =
    payment.held &&
    !!draft.draftedBy &&
    !!approvedBy &&
    draft.draftedBy !== approvedBy &&
    !!draft.reason.trim() &&
    (draft.exit === 'return_owed' ||
      (!!invoice &&
        invoice.open &&
        invoice.id === draft.invoiceId &&
        invoice.tenantId === payment.tenantId &&
        invoice.currency === payment.currency &&
        invoice.outstandingMinor === payment.amountMinor));
  if (!approved) refuse('PLATFORM_PAYMENT_EXIT_REFUSED');
}
