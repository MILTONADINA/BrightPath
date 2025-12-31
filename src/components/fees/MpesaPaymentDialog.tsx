import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useInitiateMpesaPayment, usePaymentStatus } from "@/hooks/useMpesa";
import { Badge } from "@/components/ui/badge";
import { Invoice } from "@/types/common";
import { ErrorDisplay } from "@/components/error/ErrorDisplay";
import { useToast } from "@/hooks/use-toast";

interface MpesaPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice;
  balance: number;
}

export function MpesaPaymentDialog({ open, onOpenChange, invoice, balance }: MpesaPaymentDialogProps) {
  const [formData, setFormData] = useState({
    phone_number: "",
    amount: balance?.toString() || ""
  });
  const [lastPaymentId, setLastPaymentId] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<unknown>(null);
  const [timeoutId, setTimeoutId] = useState<NodeJS.Timeout | null>(null);
  const { toast } = useToast();

  const initiateMpesaMutation = useInitiateMpesaPayment();
  const { data: paymentStatus, isLoading: isCheckingStatus } = usePaymentStatus(lastPaymentId);

  // Handle payment timeout (30 seconds)
  useEffect(() => {
    if (lastPaymentId && !paymentStatus) {
      const timeout = setTimeout(() => {
        setPaymentError(new Error("PAYMENT_TIMEOUT"));
        toast({
          title: "Payment timed out",
          description: "The payment request timed out. Please check your phone for the M-Pesa prompt, or try again.",
          variant: "destructive",
        });
      }, 30000); // 30 seconds
      setTimeoutId(timeout);
    }

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [lastPaymentId, paymentStatus, timeoutId, toast]);

  // Clear timeout when payment completes
  useEffect(() => {
    if (paymentStatus?.status === "completed" || paymentStatus?.status === "failed") {
      if (timeoutId) {
        clearTimeout(timeoutId);
        setTimeoutId(null);
      }
      setPaymentError(null);
    }
  }, [paymentStatus, timeoutId]);

  const handleSubmit = async () => {
    // Validate phone number
    const phoneInput = formData.phone_number.replace(/\s/g, "");
    if (!phoneInput || phoneInput.length < 9) {
      setPaymentError(new Error("Invalid phone number format. Please enter a valid phone number."));
      toast({
        title: "Invalid Phone Number",
        description: "Please enter a valid phone number (e.g., 0712345678 or 254712345678)",
        variant: "destructive",
      });
      return;
    }

    // Format phone number to start with 254
    let phone = phoneInput;
    if (phone.startsWith("0")) {
      phone = "254" + phone.substring(1);
    } else if (!phone.startsWith("254")) {
      phone = "254" + phone;
    }

    // Validate amount
    const amount = parseFloat(formData.amount);
    if (isNaN(amount) || amount <= 0) {
      setPaymentError(new Error("Invalid amount. Please enter a valid amount."));
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid payment amount greater than 0",
        variant: "destructive",
      });
      return;
    }

    setPaymentError(null);

    try {
      const result = await initiateMpesaMutation.mutateAsync({
        invoiceId: invoice.id,
        phoneNumber: phone,
        amount: parseFloat(formData.amount),
      });

      if (result?.paymentId) {
        setLastPaymentId(result.paymentId);
      } else if (result?.success === false) {
        // Error already shown by mutation
        setPaymentError(result.error || new Error("Payment initiation failed"));
        return;
      }
    } catch (error: unknown) {
      setPaymentError(error);
      const errorMessage = error instanceof Error ? error.message : String(error);

      // Check for specific error types
      if (errorMessage.includes("insufficient funds") || errorMessage.includes("balance too low")) {
        toast({
          title: "Insufficient funds",
          description: "Payment failed because there aren't enough funds in your M-Pesa account. Please top up and try again.",
          variant: "destructive",
        });
      } else if (errorMessage.includes("timeout") || errorMessage.includes("timed out")) {
        toast({
          title: "Payment timed out",
          description: "Your payment request timed out. Please check your phone for the payment prompt, or try again.",
          variant: "destructive",
        });
      } else if (errorMessage.includes("unavailable") || errorMessage.includes("service down")) {
        toast({
          title: "M-Pesa service unavailable",
          description: "M-Pesa is temporarily unavailable. Please try again in a few minutes, or pay directly at the school office.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Payment failed",
          description: "We couldn't process your payment. Please try again or contact support if the problem persists.",
          variant: "destructive",
        });
      }

      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Payment initiation error:', error);
      });
    }
  };

  const handleClose = () => {
    setLastPaymentId(null);
    setFormData({ phone_number: "", amount: balance?.toString() || "" });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="mpesa-payment-dialog">
        <DialogHeader>
          <DialogTitle>M-Pesa Payment</DialogTitle>
          <DialogDescription>
            {lastPaymentId ? (
              "Waiting for payment confirmation..."
            ) : (
              "Pay your invoice using M-Pesa. You will receive an STK Push prompt on your phone."
            )}
          </DialogDescription>
        </DialogHeader>

        {paymentError && (
          <ErrorDisplay
            error={paymentError}
            context="payment"
            onRetry={() => {
              setPaymentError(null);
              setLastPaymentId(null);
            }}
            variant="inline"
          />
        )}

        {lastPaymentId ? (
          <div className="space-y-6 py-4">
            {/* Prominent "Check your phone" section */}
            <div className="text-center space-y-4">
              {paymentStatus?.status === "completed" ? (
                <div className="flex flex-col items-center space-y-3">
                  <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center">
                    <CheckCircleIcon className="h-12 w-12 text-green-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-green-700">Payment Successful!</h3>
                  <p className="text-muted-foreground">Your invoice has been updated.</p>
                </div>
              ) : paymentStatus?.status === "failed" ? (
                <div className="flex flex-col items-center space-y-3">
                  <div className="w-20 h-20 rounded-full bg-red-100 flex items-center justify-center">
                    <ErrorIcon className="h-12 w-12 text-red-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-red-700">Payment Failed</h3>
                  <p className="text-muted-foreground">Please check your phone and try again.</p>
                </div>
              ) : (
                <div className="flex flex-col items-center space-y-3">
                  <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center animate-pulse">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <h3 className="text-xl font-semibold">Check Your Phone</h3>
                  <p className="text-muted-foreground">
                    Waiting for payment. An M-Pesa prompt has been sent to
                  </p>
                  <Badge variant="outline" className="text-lg px-4 py-2 font-mono">
                    {formData.phone_number ? 
                      `${formData.phone_number.slice(0, 4)}****${formData.phone_number.slice(-3)}` : 
                      "Your phone"
                    }
                  </Badge>
                  <p className="text-sm text-muted-foreground">
                    Enter your M-Pesa PIN to complete the payment
                  </p>
                </div>
              )}
            </div>

            {/* Status indicator */}
            {paymentStatus?.status !== "completed" && paymentStatus?.status !== "failed" && (
              <Alert className="bg-amber-50 border-amber-200">
                <CircularProgress className="h-4 w-4 animate-spin text-amber-600" />
                <AlertDescription className="text-amber-800">
                  {isCheckingStatus ? 
                    "Checking payment status..." : 
                    paymentStatus?.status === "pending" ? "Payment pending. Waiting for M-Pesa confirmation..." :
                    "Waiting for M-Pesa confirmation..."
                  }
                </AlertDescription>
              </Alert>
            )}

            {paymentStatus && (
              <div className="space-y-2 bg-muted/50 p-3 rounded-lg" data-testid="payment-status">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Status:</span>
                  <Badge variant={
                    paymentStatus.status === "completed" ? "default" :
                    paymentStatus.status === "failed" ? "destructive" : "secondary"
                  }>
                    {paymentStatus.status}
                  </Badge>
                </div>
                {lastPaymentId && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Payment ID:</span>
                    <span className="text-sm font-mono">{lastPaymentId.slice(0, 8)}...</span>
                  </div>
                )}
                {paymentStatus.transaction_ref && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Transaction:</span>
                    <span className="text-sm font-mono">{paymentStatus.transaction_ref}</span>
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
                Make sure your phone number is registered with M-Pesa. You will receive a prompt to enter your M-Pesa PIN.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  aria-label="Phone Number"
                  data-testid="phone-number-input"
                  placeholder="0712345678 or 254712345678"
                  value={formData.phone_number}
                  onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Amount (KES)</Label>
                <Input
                  id="amount"
                  aria-label="Amount"
                  data-testid="amount-input"
                  type="number"
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                />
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
              {paymentStatus?.status === "failed" && (
                <Button
                  onClick={() => {
                    setLastPaymentId(null);
                    setPaymentError(null);
                  }}
                  className="flex items-center gap-2"
                >
                  <RefreshIcon className="h-4 w-4" />
                  Try Again
                </Button>
              )}
            </>
          ) : (
            <>
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={initiateMpesaMutation.isPending}
                aria-label="Send M-Pesa Prompt"
                data-testid="send-mpesa-prompt-button"
              >
                {initiateMpesaMutation.isPending ? (
                  <>
                    <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  "Send M-Pesa Prompt"
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
