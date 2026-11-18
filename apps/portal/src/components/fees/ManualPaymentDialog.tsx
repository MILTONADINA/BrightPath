/**
 * Manual payment entry point on the invoice list. Hands off to the V1
 * settlement screen (see SettlementHandoffDialog); it never posts to the
 * refused legacy POST /finance/payments.
 */
import { SettlementHandoffDialog } from "./SettlementHandoffDialog";

interface ManualPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: string;
  invoiceNumber: string;
  outstandingAmount: string;
  studentId?: string;
  currency?: string | null;
}

export function ManualPaymentDialog({ open, onOpenChange, invoiceNumber }: ManualPaymentDialogProps) {
  return <SettlementHandoffDialog open={open} onOpenChange={onOpenChange} invoiceNumber={invoiceNumber} />;
}
