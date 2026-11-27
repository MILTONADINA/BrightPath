import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import CircularProgress from "@mui/material/CircularProgress";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import { Box } from "@mui/material";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { StripeCardForm } from "@/components/payments/StripeCardForm";
import { StripeProvider } from "@/components/payments/StripeProvider";
import type { Invoice } from "@/types/common";
import { formatCurrency } from "@/lib/utils";
import { useInitiateStripePayment } from "@/hooks/useStripe";
import { normalizeExactMoney } from "@/lib/exact-money";
import { gatewayPaymentUnavailableMessage } from "@/lib/payments/gateway-payment-eligibility";
import { useToast } from "@/hooks/useToast";

interface StripePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Only the identity and currency are read; summary rows satisfy this. */
  invoice: Pick<Invoice, "id" | "currency">;
  balance: string;
}

interface StripeIntentView {
  clientSecret: string;
  paymentIntentId: string;
  publishableKey: string;
  /** Unit the backend raised the intent in — the invoice's own currency. */
  currency: string;
}

export function StripePaymentDialog({ open, onOpenChange, invoice, balance }: StripePaymentDialogProps) {
  const [intent, setIntent] = useState<StripeIntentView | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const initiateStripeMutation = useInitiateStripePayment();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  // invoices.currency is `VARCHAR(3) DEFAULT 'KES'` and nullable on legacy
  // rows; a stored NULL means the pre-multi-currency default.
  const invoiceCurrency = invoice.currency ?? "KES";
  const unavailableMessage = gatewayPaymentUnavailableMessage('stripe', balance, invoice.currency);

  const handleClose = useCallback(() => {
    setIntent(null);
    setErrorMessage(null);
    onOpenChange(false);
  }, [onOpenChange]);

  const handleSubmit = async () => {
    setErrorMessage(null);
    // INV-MONEY-002: StripeIntentDto.amount is an exact decimal string. A
    // balance that cannot be carried exactly must stop here rather than be
    // rounded onto a real card charge.
    const exactAmount = normalizeExactMoney(balance);
    if (exactAmount === null) {
      setErrorMessage("Payment amount is unavailable");
      return;
    }
    try {
      const result = await initiateStripeMutation.mutateAsync({
        invoiceId: invoice.id,
        amount: exactAmount,
      });
      if (result?.clientSecret && result?.paymentIntentId && result?.publishableKey) {
        setIntent({
          clientSecret: result.clientSecret,
          paymentIntentId: result.paymentIntentId,
          publishableKey: result.publishableKey,
          // The server-resolved unit. Fall back to the invoice's own column
          // rather than a literal, so an older backend still labels correctly.
          currency: result.currency ?? invoiceCurrency,
        });
        return;
      }
      setErrorMessage("Failed to open the secure card form");
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const handleConfirmed = () => {
    void queryClient.invalidateQueries({ queryKey: ["payments"] });
    void queryClient.invalidateQueries({ queryKey: ["invoices"] });
    toast({
      title: "Payment Confirmed",
      description: "Stripe accepted the payment. Your invoice is being updated.",
    });
    handleClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent maxWidth="md" data-testid="stripe-payment-dialog">
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CreditCardIcon sx={{ height: 20, width: 20 }} />
            Card Payment (Stripe)
          </DialogTitle>
          <DialogDescription>
            {intent
              ? `Complete the secure card form for ${formatCurrency(balance, invoiceCurrency)}`
              : `Pay ${formatCurrency(balance, invoiceCurrency)} using a credit or debit card`}
          </DialogDescription>
        </DialogHeader>

        {errorMessage && (
          <Alert variant="destructive">
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {intent ? (
          <StripeProvider
            clientSecret={intent.clientSecret}
            publishableKey={intent.publishableKey}
          >
            <StripeCardForm
              amount={balance}
              currency={intent.currency}
              onSuccess={handleConfirmed}
              onError={setErrorMessage}
            />
          </StripeProvider>
        ) : (
          <>
            <Alert>
              <InfoIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                {unavailableMessage ?? 'Your card details are collected and confirmed directly by Stripe.'}
              </AlertDescription>
            </Alert>
            <Box sx={{ p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Amount to pay:</Box>
                <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>
                  {formatCurrency(balance, invoiceCurrency)}
                </Box>
              </Box>
            </Box>
          </>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={initiateStripeMutation.isPending}
          >
            Cancel
          </Button>
          {!intent && (
            <Button onClick={() => { void handleSubmit(); }} disabled={initiateStripeMutation.isPending || !!unavailableMessage}>
              {initiateStripeMutation.isPending ? (
                <>
                  <CircularProgress size={16} sx={{ mr: 1 }} />
                  Opening secure form...
                </>
              ) : (
                <>
                  <CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Pay with Card
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
