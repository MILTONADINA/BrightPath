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
import { useToast } from "@/hooks/use-toast";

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
      <DialogContent className="sm:max-w-md" data-testid="stripe-payment-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCardIcon className="h-5 w-5" />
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
            <ErrorIcon className="h-4 w-4" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {lastPaymentId ? (
          <div className="space-y-4">
            <Alert variant={paymentStatus?.status === "completed" ? "default" : paymentStatus?.status === "failed" ? "destructive" : "default"}>
              {isCheckingStatus ? (
                <>
                  <CircularProgress className="h-4 w-4 animate-spin" />
                  <AlertDescription>Processing payment...</AlertDescription>
                </>
              ) : paymentStatus?.status === "completed" ? (
                <>
                  <CheckCircleIcon className="h-4 w-4" />
                  <AlertDescription>Payment successful! Your invoice has been updated.</AlertDescription>
                </>
              ) : paymentStatus?.status === "failed" ? (
                <>
                  <ErrorIcon className="h-4 w-4" />
                  <AlertDescription>Payment failed. Please try again or contact support.</AlertDescription>
                </>
              ) : (
                <>
                  <CircularProgress className="h-4 w-4 animate-spin" />
                  <AlertDescription>
                    Waiting for payment confirmation...
                  </AlertDescription>
                </>
              )}
            </Alert>

            {paymentStatus && (
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Status:</span>
                  <Badge variant={
                    paymentStatus.status === "completed" ? "default" :
                    paymentStatus.status === "failed" ? "destructive" : "secondary"
                  }>
                    {paymentStatus.status}
                  </Badge>
                </div>
                {paymentStatus.transaction_ref && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Transaction:</span>
                    <span className="text-sm font-mono">{paymentStatus.transaction_ref}</span>
                  </div>
                )}
                {paymentStatus.amount && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Amount:</span>
                    <span className="text-sm font-medium">{formatCurrency(paymentStatus.amount)}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <Alert>
              <InfoIcon className="h-4 w-4" />
              <AlertDescription>
                Your payment will be processed securely through Stripe. You can use any major credit or debit card.
              </AlertDescription>
            </Alert>

            <div className="p-4 bg-muted rounded-lg">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Amount to pay:</span>
                <span className="text-lg font-bold">{formatCurrency(balance)}</span>
              </div>
            </div>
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
                  <CheckCircleIcon className="mr-2 h-4 w-4" />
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
                    <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <CreditCardIcon className="mr-2 h-4 w-4" />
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

