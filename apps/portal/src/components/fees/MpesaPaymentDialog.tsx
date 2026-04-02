import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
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
import { useToast } from "@/hooks/useToast";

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
      <DialogContent sx={{ maxWidth: { sm: 'md' } }} data-testid="mpesa-payment-dialog">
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
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
            {/* Prominent "Check your phone" section */}
            <Box sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 2 }}>
              {paymentStatus?.status === "completed" ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ width: 80, height: 80, borderRadius: '50%', bgcolor: 'success.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <CheckCircleIcon sx={{ height: 48, width: 48, color: 'success.dark' }} />
                  </Box>
                  <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 600, color: 'success.dark' }}>Payment Successful!</Box>
                  <Box component="p" sx={{ color: 'text.secondary' }}>Your invoice has been updated.</Box>
                </Box>
              ) : paymentStatus?.status === "failed" ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ width: 80, height: 80, borderRadius: '50%', bgcolor: 'error.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <ErrorIcon sx={{ height: 48, width: 48, color: 'error.dark' }} />
                  </Box>
                  <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 600, color: 'error.dark' }}>Payment Failed</Box>
                  <Box component="p" sx={{ color: 'text.secondary' }}>Please check your phone and try again.</Box>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ width: 80, height: 80, borderRadius: '50%', bgcolor: 'primary.light', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'pulse 2s infinite' }}>
                    <svg xmlns="http://www.w3.org/2000/svg" style={{ height: 48, width: 48 }} fill="none" viewBox="0 0 24 24" stroke="currentColor"> {/* svg element */}
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                  </Box>
                  <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 600 }}>Check Your Phone</Box>
                  <Box component="p" sx={{ color: 'text.secondary' }}>
                    Waiting for payment. An M-Pesa prompt has been sent to
                  </Box>
                  <Badge variant="outline" sx={{ fontSize: '1.125rem', px: 2, py: 1, fontFamily: 'monospace' }}>
                    {formData.phone_number ?
                      `${formData.phone_number.slice(0, 4)}****${formData.phone_number.slice(-3)}` :
                      "Your phone"
                    }
                  </Badge>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Enter your M-Pesa PIN to complete the payment
                  </Box>
                </Box>
              )}
            </Box>

            {/* Status indicator */}
            {paymentStatus?.status !== "completed" && paymentStatus?.status !== "failed" && (
              <Alert sx={{ bgcolor: 'warning.light', borderColor: 'warning.main' }}>
                <CircularProgress sx={{ height: 16, width: 16, color: 'warning.dark' }} />
                <AlertDescription>
                  {isCheckingStatus ?
                    "Checking payment status..." :
                    paymentStatus?.status === "pending" ? "Payment pending. Waiting for M-Pesa confirmation..." :
                    "Waiting for M-Pesa confirmation..."
                  }
                </AlertDescription>
              </Alert>
            )}

            {paymentStatus && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, bgcolor: 'action.hover', p: 1.5, borderRadius: 2 }} data-testid="payment-status">
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Status:</Box>
                  <Badge variant={
                    paymentStatus.status === "completed" ? "default" :
                    paymentStatus.status === "failed" ? "destructive" : "secondary"
                  }>
                    {paymentStatus.status}
                  </Badge>
                </Box>
                {lastPaymentId && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Payment ID:</Box>
                    <Box component="span" sx={{ fontSize: '0.875rem', fontFamily: 'monospace' }}>{lastPaymentId.slice(0, 8)}...</Box>
                  </Box>
                )}
                {paymentStatus.transaction_ref && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Transaction:</Box>
                    <Box component="span" sx={{ fontSize: '0.875rem', fontFamily: 'monospace' }}>{paymentStatus.transaction_ref}</Box>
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
                Make sure your phone number is registered with M-Pesa. You will receive a prompt to enter your M-Pesa PIN.
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  aria-label="Phone Number"
                  data-testid="phone-number-input"
                  placeholder="0712345678 or 254712345678"
                  value={formData.phone_number}
                  onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              {paymentStatus?.status === "failed" && (
                <Button
                  onClick={() => {
                    setLastPaymentId(null);
                    setPaymentError(null);
                  }}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                >
                  <RefreshIcon sx={{ height: 16, width: 16 }} />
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
                    <CircularProgress sx={{ mr: 1, height: 16, width: 16 }} />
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
