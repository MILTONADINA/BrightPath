import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { UnmatchedPayment } from "@/lib/api/finance";
import { formatStoredFeeBalance, formatStoredFeeMoney } from "@/lib/fee-currency";
import Box from "@mui/material/Box";
import { ProviderOutcomePanel } from "@/components/ux/ProviderOutcomePanel";
import { unknownOutcomeFromError } from "@/components/ux/ux-provider-outcome";

interface MatchPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedPayment: UnmatchedPayment | null;
  selectedInvoiceId: string;
  setSelectedInvoiceId: (id: string) => void;
  studentInvoices:
    | Array<{
        id: string;
        invoice_number: string;
        /** INV-TRUTH-002: the option label derives outstanding from these two
         *  columns. The stored `balance` is NOT authoritative — it has no
         *  DEFAULT, so untouched rows carry NULL — and is kept here only
         *  because the wire still sends it. */
        total_amount: string | null;
        amount_paid?: string | null;
        balance?: string | null;
        /** Each option states its own unit; matching across currencies must
         *  be visible, not hidden behind a shared "KSh". */
        currency?: string | null;
      }>
    | undefined;
  onMatch: () => void;
  isPending: boolean;
  /**
   * FR-010: the last match attempt's error. An unknown outcome (reconcile
   * required, or sent but unanswered) withdraws "Confirm Match" and offers
   * check status by the payment reference only.
   */
  matchError?: unknown;
}

export function MatchPaymentDialog({
  open,
  onOpenChange,
  selectedPayment,
  selectedInvoiceId,
  setSelectedInvoiceId,
  studentInvoices,
  onMatch,
  isPending,
  matchError = null,
}: MatchPaymentDialogProps) {
  const unknownOutcome = unknownOutcomeFromError(matchError, selectedPayment?.id ?? null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Match Payment to Invoice</DialogTitle>
          <DialogDescription>
            Select an invoice to match with payment {selectedPayment?.receipt_number}
          </DialogDescription>
        </DialogHeader>

        {selectedPayment && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>Payment: {selectedPayment.receipt_number}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {selectedPayment.students?.first_name} {selectedPayment.students?.last_name}
                  </Box>
                </div>
                <Box component="p" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>{formatStoredFeeMoney(selectedPayment.amount, selectedPayment.currency)}</Box>
              </Box>
            </Box>

            <ArrowForwardIcon sx={{ mx: 'auto', height: 24, width: 24, color: 'text.secondary' }} />

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Select Invoice</Box>
              <Select value={selectedInvoiceId} onValueChange={setSelectedInvoiceId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose an invoice to match" />
                </SelectTrigger>
                <SelectContent>
                  {studentInvoices?.map((invoice) => (
                    <SelectItem key={invoice.id} value={invoice.id}>
                      {/* INV-TRUTH-002: derive from the ledger; the stored `balance` has no DEFAULT and NULL || 0 offered a settled invoice for matching. */}
                      {invoice.invoice_number} - Balance: {formatStoredFeeBalance(invoice.total_amount, invoice.amount_paid, invoice.currency)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(!studentInvoices || studentInvoices.length === 0) && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  No unpaid invoices found for this student
                </Box>
              )}
            </Box>
          </Box>
        )}

        {unknownOutcome ? <ProviderOutcomePanel reference={unknownOutcome.reference} headingLevel="h3" /> : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {unknownOutcome ? null : (
            <Button onClick={onMatch} disabled={!selectedInvoiceId || isPending}>
              {isPending ? "Matching..." : "Confirm Match"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
