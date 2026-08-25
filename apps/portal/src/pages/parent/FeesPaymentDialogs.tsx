/**
 * Payment dialogs section for ParentFees page
 */
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";
import { AirtelMoneyPaymentDialog } from "@/components/fees/AirtelMoneyPaymentDialog";
import { MTNMobileMoneyPaymentDialog } from "@/components/fees/MTNMobileMoneyPaymentDialog";
import { StripePaymentDialog } from "@/components/fees/StripePaymentDialog";
import { ManualPaymentDialog } from "@/components/fees/ManualPaymentDialog";
import { BankTransferDialog } from "@/components/fees/BankTransferDialog";
import { PaymentMethodSelector } from "@/components/fees/PaymentMethodSelector";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import Box from "@mui/material/Box";

export interface InvoiceWithDetails {
  id: string;
  invoice_number: string;
  total_amount: string;
  paid_amount: string;
  balance: string;
  status: string;
  due_date: string;
  student_id: string;
  currency: string | null;
  students?: {
    profiles?: {
      full_name: string;
    };
    admission_number: string;
  };
}

interface FeesPaymentDialogsProps {
  selectedInvoice: InvoiceWithDetails | null;
  paymentMethod: string;
  paymentMethodDialogOpen: boolean;
  setPaymentMethodDialogOpen: (open: boolean) => void;
  handlePaymentMethodSelect: (method: string) => void;
  mpesaDialogOpen: boolean;
  setMpesaDialogOpen: (open: boolean) => void;
  airtelDialogOpen: boolean;
  setAirtelDialogOpen: (open: boolean) => void;
  mtnDialogOpen: boolean;
  setMtnDialogOpen: (open: boolean) => void;
  manualPaymentDialogOpen: boolean;
  setManualPaymentDialogOpen: (open: boolean) => void;
  bankTransferDialogOpen: boolean;
  setBankTransferDialogOpen: (open: boolean) => void;
  stripeDialogOpen: boolean;
  setStripeDialogOpen: (open: boolean) => void;
}

export function FeesPaymentDialogs({
  selectedInvoice,
  paymentMethod,
  paymentMethodDialogOpen,
  setPaymentMethodDialogOpen,
  handlePaymentMethodSelect,
  mpesaDialogOpen,
  setMpesaDialogOpen,
  airtelDialogOpen,
  setAirtelDialogOpen,
  mtnDialogOpen,
  setMtnDialogOpen,
  manualPaymentDialogOpen,
  setManualPaymentDialogOpen,
  bankTransferDialogOpen,
  setBankTransferDialogOpen,
  stripeDialogOpen,
  setStripeDialogOpen,
}: FeesPaymentDialogsProps) {
  return (
    <>
      {/* Payment Method Selection Dialog */}
      <Dialog open={paymentMethodDialogOpen} onOpenChange={setPaymentMethodDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Select Payment Method</DialogTitle>
            <DialogDescription>
              Choose how you want to pay invoice {selectedInvoice?.invoice_number}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <PaymentMethodSelector
              value={paymentMethod}
              onValueChange={handlePaymentMethodSelect}
              includeManualMethods={true}
            />
            {selectedInvoice && (
              <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Amount to pay:</Box>
                {/* INV-MONEY-001: balances inherit their invoice row's unit;
                    a tenant/profile default can mislabel historical invoices. */}
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatStoredFeeMoney(selectedInvoice.balance, selectedInvoice.currency)}</Box>
              </Box>
            )}
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentMethodDialogOpen(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* M-Pesa Payment Dialog */}
      {selectedInvoice && (
        <MpesaPaymentDialog
          open={mpesaDialogOpen}
          onOpenChange={setMpesaDialogOpen}
          invoice={selectedInvoice}
          balance={selectedInvoice.balance}
        />
      )}

      {/* Airtel Money Payment Dialog */}
      {selectedInvoice && (
        <AirtelMoneyPaymentDialog
          open={airtelDialogOpen}
          onOpenChange={setAirtelDialogOpen}
          invoice={selectedInvoice}
          balance={selectedInvoice.balance}
        />
      )}

      {/* MTN Mobile Money Payment Dialog */}
      {selectedInvoice && (
        <MTNMobileMoneyPaymentDialog
          open={mtnDialogOpen}
          onOpenChange={setMtnDialogOpen}
          invoice={selectedInvoice}
          balance={selectedInvoice.balance}
        />
      )}

      {/* Manual Payment Dialog */}
      {selectedInvoice && (
        <ManualPaymentDialog
          open={manualPaymentDialogOpen}
          onOpenChange={setManualPaymentDialogOpen}
          invoiceId={selectedInvoice.id}
          invoiceNumber={selectedInvoice.invoice_number}
          studentId={selectedInvoice.student_id}
          outstandingAmount={selectedInvoice.balance}
          currency={selectedInvoice.currency}
        />
      )}

      {/* Bank Transfer Dialog */}
      {selectedInvoice && (
        <BankTransferDialog
          open={bankTransferDialogOpen}
          onOpenChange={setBankTransferDialogOpen}
          invoiceId={selectedInvoice.id}
          invoiceNumber={selectedInvoice.invoice_number}
          amount={selectedInvoice.balance}
          currency={selectedInvoice.currency}
        />
      )}

      {/* Stripe Payment Dialog */}
      {selectedInvoice && (
        <StripePaymentDialog
          open={stripeDialogOpen}
          onOpenChange={setStripeDialogOpen}
          invoice={selectedInvoice}
          balance={selectedInvoice.balance}
        />
      )}
    </>
  );
}
