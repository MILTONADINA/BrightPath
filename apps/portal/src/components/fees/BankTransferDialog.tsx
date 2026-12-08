import { useState } from "react";
import { copyText } from '@/lib/exports/portal-export';
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ErrorIcon from "@mui/icons-material/Error";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { toExactMoneyString } from "@/lib/exact-money";
import { Box } from "@mui/material";
import { loadPayableBankAccounts } from "./bank-transfer-destination.helper";

interface BankTransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: string;
  invoiceNumber: string;
  amount: string;
  currency: string | null;
}

export function BankTransferDialog({
  open,
  onOpenChange,
  invoiceId,
  invoiceNumber,
  amount,
  currency,
}: BankTransferDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [transactionReference, setTransactionReference] = useState("");
  const [notes, setNotes] = useState("");
  const [copied, setCopied] = useState(false);
  // INV-MONEY-001: this is invoice money, not bank-account money. The old
  // formatter either defaulted to KES or borrowed the destination account's
  // unit; carry the selected invoice row's unit and fail closed if it is absent.
  const formattedAmount = formatStoredFeeMoney(amount, currency);

  // Fetch the school's payable bank accounts. The FIN_ROLES /finance/bank-accounts
  // list 403s parents/students (and exposes balances/transactions), so this
  // parent-facing dialog reads the payer-scoped /finance/bank-transfer/accounts
  // endpoint (PAY_ROLES) which returns only the non-sensitive primary-first
  // fields, tenant-scoped from the caller's JWT.
  const { data: bankAccounts, isLoading: isLoadingAccounts } = useQuery({
    queryKey: ["payable-bank-accounts", profile?.tenant_id, invoiceId],
    queryFn: () => loadPayableBankAccounts(invoiceId),
    enabled: open && !!profile?.tenant_id,
  });

  const primaryAccount = bankAccounts?.[0];

  // Create pending payment record
  const createPaymentMutation = useMutation({
    mutationFn: async () => {
      if (!transactionReference.trim()) {
        throw new Error("Transaction reference is required");
      }

      // Record the pending bank transfer via the parent/student self-service
      // endpoint. POST /finance/payments is Roles(ADMIN,FINANCE) and would 403
      // this parent-facing flow; /finance/bank-transfer derives student_id from
      // the invoice and enforces per-charge ownership server-side, so the client
      // sends only the invoice, amount, reference and notes (never student_id).
      // INV-MONEY-002: BankTransferDto.amount is @IsExactMoney — an exact
      // decimal string. `toExactMoneyString` throws (surfacing the onError
      // toast) rather than posting a rounded or non-finite figure.
      const paymentResponse = await backendApi.post('/finance/bank-transfer', {
        invoice_id: invoiceId,
        amount: toExactMoneyString(amount),
        payment_reference: transactionReference.trim(),
        notes: notes.trim() || undefined,
        bank_account_id: primaryAccount?.id || undefined,
      });

      const payment = paymentResponse.data;

      // Best-effort finance-team notification via the canonical notifications
      // endpoint (POST /notifications -> NotificationTemplatesController). Tenant
      // is taken from the caller's JWT server-side; this side-effect must never
      // fail the payment submission, so it stays wrapped in try/catch.
      if (profile?.tenant_id) {
        try {
          await backendApi.post('/notifications', {
            user_id: profile.id,
            title: "Bank Transfer Payment Pending",
            message: `Invoice ${invoiceNumber}: Bank transfer payment of ${formattedAmount} pending verification. Reference: ${transactionReference}`,
            type: "payment_pending",
          });
        } catch {
          // Notification is non-critical; the payment was already recorded above.
        }
      }

      return payment;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
      void queryClient.invalidateQueries({ queryKey: ["payments"] });
      toast.success("Payment submitted for verification. You'll be notified once it's confirmed.");
      onOpenChange(false);
      setTransactionReference("");
      setNotes("");
    },
    onError: (error: Error) => {
      toast.error(`Failed to submit payment: ${error.message}`);
    },
  });

  const handleCopyAccountDetails = () => {
    if (!primaryAccount) return;

    const accountDetails = `Bank: ${primaryAccount.bank_name}\nAccount Name: ${primaryAccount.account_name}\nAccount Number: ${primaryAccount.account_number}\nCurrency: ${primaryAccount.currency}\nAmount: ${formattedAmount}\nReference: ${invoiceNumber}`;

    copyText(accountDetails)
      .then(() => {
        setCopied(true);
        toast.success('Bank account details copied to clipboard');
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        toast.error('Could not copy bank account details');
      });
  };

  if (isLoadingAccounts) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bank Transfer Payment</DialogTitle>
            <DialogDescription>Loading bank account details...</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
  }

  if (!primaryAccount) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bank Transfer Payment</DialogTitle>
            <DialogDescription>Bank account not configured</DialogDescription>
          </DialogHeader>
          <Alert>
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Bank account details are not configured. Please contact the school administration for payment instructions.
            </AlertDescription>
          </Alert>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>Bank Transfer Payment</DialogTitle>
          <DialogDescription>
            Transfer the payment amount to the school's bank account below
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert>
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Invoice <strong>{invoiceNumber}</strong> - Amount: <strong>{formattedAmount}</strong>
            </AlertDescription>
          </Alert>

          <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="h3" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
                <BusinessIcon sx={{ height: 20, width: 20 }} />
                School Bank Account Details
              </Box>
              <Button variant="outline" size="sm" onClick={handleCopyAccountDetails}>
                {copied ? (
                  <>
                    <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Copied
                  </>
                ) : (
                  <>
                    <ContentCopyIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Copy Details
                  </>
                )}
              </Button>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <div>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Bank Name</Label>
                <Box component="p" sx={{ fontWeight: 500 }}>{primaryAccount.bank_name}</Box>
              </div>
              <div>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Account Name</Label>
                <Box component="p" sx={{ fontWeight: 500 }}>{primaryAccount.account_name}</Box>
              </div>
              <div>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Account Number</Label>
                <Box component="p" sx={{ fontWeight: 500, fontFamily: 'monospace' }}>{primaryAccount.account_number}</Box>
              </div>
              <div>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Amount</Label>
                <Box component="p" sx={{ fontWeight: 500 }}>{formattedAmount}</Box>
              </div>
              <div>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Destination Currency</Label>
                <Box component="p" sx={{ fontWeight: 500 }}>{primaryAccount.currency}</Box>
              </div>
            </Box>

            <Box sx={{ pt: 1, borderTop: 1, borderColor: 'divider' }}>
              <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Payment Reference</Label>
              <Box component="p" sx={{ fontWeight: 500, fontFamily: 'monospace', fontSize: '0.875rem' }}>{invoiceNumber}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                Use this invoice number as the payment reference when making the transfer
              </Box>
            </Box>
          </Box>

          <Alert>
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              After completing the bank transfer, enter the transaction reference number below to submit your payment for verification.
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="transaction-reference">Transaction Reference Number *</Label>
            <Input
              id="transaction-reference"
              value={transactionReference}
              onChange={(e) => setTransactionReference(e.target.value)}
              placeholder="Enter the transaction reference from your bank"
              required
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              This is the reference number provided by your bank after completing the transfer
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="notes">Additional Notes (Optional)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any additional information about this payment..."
              rows={3}
            />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, bgcolor: 'grey.100', borderRadius: 2 }}>
            <Badge variant="outline">Pending Verification</Badge>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Your payment will be verified by the finance team within 1-2 business days
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => createPaymentMutation.mutate()}
            disabled={createPaymentMutation.isPending || !transactionReference.trim()}
          >
            {createPaymentMutation.isPending ? "Submitting..." : "Submit Payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
