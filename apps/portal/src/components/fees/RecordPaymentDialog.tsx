/**
 * "Record Payment" on the invoice detail page. Hands off to the V1 settlement
 * screen (see SettlementHandoffDialog); it never posts to the refused legacy
 * POST /finance/payments.
 */
import type { Invoice } from "@/types/common";
import { SettlementHandoffDialog } from "./SettlementHandoffDialog";

interface RecordPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice;
  balance: string;
}

export function RecordPaymentDialog({ open, onOpenChange, invoice }: RecordPaymentDialogProps) {
  return (
    <SettlementHandoffDialog
      open={open}
      onOpenChange={onOpenChange}
      invoiceNumber={invoice.invoice_number}
    />
  );
}
