import { useState, useEffect, useCallback } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Invoice } from "@/types/common";
import { formatCurrency } from "@/lib/utils";
import { useInitiateStripePayment, useStripePaymentStatus } from "@/hooks/useStripe";
import { useToast } from "@/hooks/useToast";
import { Box } from "@mui/material";

interface StripePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice;
  balance: number;
}

export function StripePaymentDialog({ open, onOpenChange, invoice, balance }: StripePaymentDialogProps) {
  const [lastPaymentId, setLastPaymentId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { toast } = useToast();

  const initiateStripeMutation = useInitiateStripePayment();
  const { data: paymentStatus, isLoading: isCheckingStatus } = useStripePaymentStatus(lastPaymentId);

  const handleClose = useCallback(() => {
    setLastPaymentId(null);
    setErrorMessage(null);
    onOpenChange(false);
  }, [onOpenChange]);

  useEffect(() => {
    if (paymentStatus?.status === "completed") {
      toast({
        title: "Payment Successful",
        description: "Your payment has been processed successfully.",
      });
      const timeoutId = setTimeout(() => {
        handleClose();
      }, 2000);
      return () => clearTimeout(timeoutId);
    } else if (paymentStatus?.status === "failed") {
      setErrorMessage("Payment failed. Please try again or use a different payment method.");
    }
  }, [paymentStatus, toast, handleClose]);

  const handleSubmit = async () => {
    setErrorMessage(null);

    try {
      const result = await initiateStripeMutation.mutateAsync({
        invoiceId: invoice.id,
        amount: balance,
      });

      if (result?.paymentId) {
        setLastPaymentId(result.paymentId);
        // Redirect to Stripe Checkout or show payment form
        if (result?.checkoutUrl) {
          window.location.href = result.checkoutUrl;
        } else if (result?.clientSecret) {
          // In a full implementation, you would initialize Stripe Elements here
          // For now, we'll show a message
          toast({
            title: "Payment Processing",
            description: "Please complete the payment using the secure form.",
          });
        }
      } else if (result?.success === false) {
        setErrorMessage(result.error || "Failed to initiate payment");
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      setErrorMessage(errorMessage);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent sx={{ maxWidth: { sm: 'md' } }} data-testid="stripe-payment-dialog">
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CreditCardIcon sx={{ height: 20, width: 20 }} />
            Card Payment (Stripe)
          </DialogTitle>
          <DialogDescription>
            {lastPaymentId ? (
              "Processing your payment..."
            ) : (
              `Pay ${formatCurrency(balance)} using a credit or debit card`
            )}
          </DialogDescription>
        </DialogHeader>

        {errorMessage && (
          <Alert variant="destructive">
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {lastPaymentId ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Alert variant={paymentStatus?.status === "completed" ? "default" : paymentStatus?.status === "failed" ? "destructive" : "default"}>
              {isCheckingStatus ? (
                <>
                  <CircularProgress sx={{ height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                  <AlertDescription>Processing payment...</AlertDescription>
                </>
              ) : paymentStatus?.status === "completed" ? (
                <>
                  <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>Payment successful! Your invoice has been updated.</AlertDescription>
                </>
              ) : paymentStatus?.status === "failed" ? (
                <>
                  <ErrorIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>Payment failed. Please try again or contact support.</AlertDescription>
                </>
              ) : (
                <>
                  <CircularProgress sx={{ height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                  <AlertDescription>
                    Waiting for payment confirmation...
                  </AlertDescription>
                </>
              )}
            </Alert>

            {paymentStatus && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Status:</Box>
                  <Badge variant={
                    paymentStatus.status === "completed" ? "default" :
                    paymentStatus.status === "failed" ? "destructive" : "secondary"
                  }>
                    {paymentStatus.status}
                  </Badge>
                </Box>
                {paymentStatus.transaction_ref && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Transaction:</Box>
                    <Box component="span" sx={{ fontSize: '0.875rem', fontFamily: 'monospace' }}>{paymentStatus.transaction_ref}</Box>
                  </Box>
                )}
                {paymentStatus.amount && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Amount:</Box>
                    <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{formatCurrency(paymentStatus.amount)}</Box>
                  </Box>
                )}
              </Box>
            )}
          </Box>
        ) : (
          <>
            <Alert>
              <InfoIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                Your payment will be processed securely through Stripe. You can use any major credit or debit card.
              </AlertDescription>
            </Alert>

            <Box sx={{ p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Amount to pay:</Box>
                <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{formatCurrency(balance)}</Box>
              </Box>
            </Box>
          </>
        )}

        <DialogFooter>
          {lastPaymentId ? (
            <>
              <Button
                variant="outline"
                onClick={handleClose}
                disabled={isCheckingStatus}
              >
                Close
              </Button>
              {paymentStatus?.status === "completed" && (
                <Button onClick={handleClose}>
                  <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Done
                </Button>
              )}
            </>
          ) : (
            <>
              <Button variant="outline" onClick={handleClose} disabled={initiateStripeMutation.isPending}>
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={initiateStripeMutation.isPending}
              >
                {initiateStripeMutation.isPending ? (
                  <>
                    <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                    Processing...
                  </>
                ) : (
                  <>
                    <CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Pay with Card
                  </>
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

