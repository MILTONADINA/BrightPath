import { useState, useEffect } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useInitiateAirtelPayment, useAirtelPaymentStatus } from "@/hooks/useAirtelMoney";
import { Badge } from "@/components/ui/badge";
import { Invoice } from "@/types/common";
import { formatStoredFeeMoney, resolveStoredFeeCurrency } from "@/lib/fee-currency";
import { normalizeExactMoney } from "@/lib/exact-money";
import { resolveDialingCode, normalizeMsisdn } from "@/lib/payments/msisdn";
import { gatewayPaymentUnavailableMessage } from "@/lib/payments/gateway-payment-eligibility";
import { Box } from "@mui/material";

interface AirtelMoneyPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Only the identity and currency are read; summary rows satisfy this. */
  invoice: Pick<Invoice, "id" | "currency">;
  balance: string;
}

export function AirtelMoneyPaymentDialog({ open, onOpenChange, invoice, balance }: AirtelMoneyPaymentDialogProps) {
  const [formData, setFormData] = useState({
    phone_number: "",
  });
  const [lastPaymentId, setLastPaymentId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [timeoutTimer, setTimeoutTimer] = useState<NodeJS.Timeout | null>(null);

  const initiateAirtelMutation = useInitiateAirtelPayment();
  const { data: paymentStatus, isLoading: isCheckingStatus, error: statusError } = useAirtelPaymentStatus(lastPaymentId);
  const paymentReference = paymentStatus?.payment_reference ?? paymentStatus?.receipt_number;

  const invoiceCurrency = resolveStoredFeeCurrency(invoice.currency);
  const unavailableMessage = gatewayPaymentUnavailableMessage('airtel', balance, invoice.currency);
  const dialingCode = resolveDialingCode(invoiceCurrency);
  const examplePlaceholder = `0712345678 or ${dialingCode}712345678`;

  useEffect(() => {
    return () => {
      if (timeoutTimer) {
        clearTimeout(timeoutTimer);
      }
    };
  }, [timeoutTimer]);

  // Handle payment timeout (60 seconds)
  useEffect(() => {
    if (lastPaymentId && paymentStatus?.status === "pending") {
      const timer = setTimeout(() => {
        setErrorMessage("Payment request timed out. Please try again or contact support.");
      }, 60000); // 60 seconds timeout
      setTimeoutTimer(timer);
    } else {
      if (timeoutTimer) {
        clearTimeout(timeoutTimer);
        setTimeoutTimer(null);
      }
    }
  }, [lastPaymentId, paymentStatus?.status, timeoutTimer]);

  // Handle status errors
  useEffect(() => {
    if (statusError) {
      const error = statusError as Error;
      if (error.message.includes("network") || error.message.includes("fetch")) {
        setErrorMessage("Network error while checking payment status. Please check your connection.");
      }
    }
  }, [statusError]);

  const handleSubmit = async () => {
    setErrorMessage(null);

    if (!invoiceCurrency) {
      setErrorMessage("Invoice currency is unavailable");
      return;
    }

    // Normalize the phone into an MSISDN using the country prefix derived from the
    // invoice currency (no hardcoded Uganda code — this is a 54-country platform).
    const normalized = normalizeMsisdn(formData.phone_number, dialingCode);
    if (!normalized.ok || !normalized.msisdn) {
      setErrorMessage(normalized.error ?? "Please enter a valid phone number");
      return;
    }
    const phone = normalized.msisdn;

    // INV-MONEY-002: the charge leaves as an exact decimal string; a balance
    // that cannot be carried exactly stops here instead of being rounded.
    const exactAmount = normalizeExactMoney(balance);
    if (exactAmount === null) {
      setErrorMessage("Payment amount is unavailable");
      return;
    }

    try {
      const result = await initiateAirtelMutation.mutateAsync({
        invoiceId: invoice.id,
        phoneNumber: phone,
        amount: exactAmount,
      });

      if (result?.paymentId) {
        setLastPaymentId(result.paymentId);
      } else if (result?.success === false) {
        setErrorMessage(result.error_message ?? "Failed to initiate payment");
      }
    } catch (error: unknown) {
      // Error handling is done in the mutation, but we can set a local error message
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage) {
        setErrorMessage(errorMessage);
      }
    }
  };

  const handleClose = () => {
    setLastPaymentId(null);
    setFormData({ phone_number: "" });
    setErrorMessage(null);
    if (timeoutTimer) {
      clearTimeout(timeoutTimer);
      setTimeoutTimer(null);
    }
    onOpenChange(false);
  };

  const handleRetry = () => {
    setLastPaymentId(null);
    setErrorMessage(null);
    setFormData({ phone_number: "" });
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent sx={{ maxWidth: { sm: 'md' } }}>
        <DialogHeader>
          <DialogTitle>Airtel Money Payment</DialogTitle>
          <DialogDescription>
            {lastPaymentId ? (
              "Waiting for payment confirmation..."
            ) : (
              `Pay ${formatStoredFeeMoney(balance, invoice.currency)} using Airtel Money. You will receive a prompt on your phone.`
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
                  <CircularProgress size={16} />
                  <AlertDescription>Checking payment status...</AlertDescription>
                </>
              ) : paymentStatus?.status === "completed" ? (
                <>
                  <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>Payment successful! Your invoice has been updated.</AlertDescription>
                </>
              ) : paymentStatus?.status === "failed" ? (
                <>
                  <CancelIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>Payment failed. Please try again or contact support.</AlertDescription>
                </>
              ) : (
                <>
                  <CircularProgress size={16} />
                  <AlertDescription>
                    Waiting for Airtel Money confirmation. Please complete the payment on your phone.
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
                {paymentReference && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Transaction:</Box>
                    <Box component="span" sx={{ fontSize: '0.875rem', fontFamily: 'monospace' }}>{paymentReference}</Box>
                  </Box>
                )}
                {paymentStatus.amount && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Amount:</Box>
                    <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{formatStoredFeeMoney(paymentStatus.amount, paymentStatus.currency)}</Box>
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
                {unavailableMessage ?? 'Make sure your phone number is registered with Airtel Money. You will receive a prompt to enter your PIN.'}
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  placeholder={examplePlaceholder}
                  value={formData.phone_number}
                  onChange={(e) => {
                    setFormData({ ...formData, phone_number: e.target.value });
                    setErrorMessage(null);
                  }}
                  disabled={initiateAirtelMutation.isPending || !!unavailableMessage}
                />
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Enter your Airtel Money registered phone number
                </Box>
              </Box>

              <Box sx={{ p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Amount to pay:</Box>
                  <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{formatStoredFeeMoney(balance, invoice.currency)}</Box>
                </Box>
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
              {(paymentStatus?.status === "failed" || errorMessage) && (
                <Button onClick={handleRetry}>
                  Try Again
                </Button>
              )}
            </>
          ) : (
            <>
              <Button variant="outline" onClick={handleClose} disabled={initiateAirtelMutation.isPending}>
                Cancel
              </Button>
              <Button
                onClick={() => { void handleSubmit(); }}
                disabled={initiateAirtelMutation.isPending || !formData.phone_number.trim() || !invoiceCurrency || !!unavailableMessage}
              >
                {initiateAirtelMutation.isPending ? (
                  <>
                    <CircularProgress size={16} sx={{ mr: 1 }} />
                    Sending...
                  </>
                ) : (
                  "Send Payment Request"
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
