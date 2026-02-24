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
import { formatCurrency } from "@/lib/utils";

interface AirtelMoneyPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice;
  balance: number;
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

  // Clear timeout on unmount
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

    // Validate phone number
    let phone = formData.phone_number.replace(/\s/g, "");
    if (!phone) {
      setErrorMessage("Phone number is required");
      return;
    }

    // Format phone number for Airtel (remove leading 0, add country code if needed)
    if (phone.startsWith("0")) {
      phone = "256" + phone.substring(1); // Uganda country code
    } else if (!phone.startsWith("256")) {
      phone = "256" + phone;
    }

    // Validate phone format
    if (!/^256\d{9}$/.test(phone)) {
      setErrorMessage("Please enter a valid phone number (e.g., 0712345678 or 256712345678)");
      return;
    }

    try {
      const result = await initiateAirtelMutation.mutateAsync({
        invoiceId: invoice.id,
        phoneNumber: phone,
        currency: invoice.currency || "UGX",
      });

      if (result?.paymentId) {
        setLastPaymentId(result.paymentId);
      } else if (result?.success === false) {
        setErrorMessage(result.error || "Failed to initiate payment");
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Airtel Money Payment</DialogTitle>
          <DialogDescription>
            {lastPaymentId ? (
              "Waiting for payment confirmation..."
            ) : (
              `Pay ${formatCurrency(balance, invoice.currency || "UGX")} using Airtel Money. You will receive a prompt on your phone.`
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
                  <AlertDescription>Checking payment status...</AlertDescription>
                </>
              ) : paymentStatus?.status === "completed" ? (
                <>
                  <CheckCircleIcon className="h-4 w-4" />
                  <AlertDescription>Payment successful! Your invoice has been updated.</AlertDescription>
                </>
              ) : paymentStatus?.status === "failed" ? (
                <>
                  <CancelIcon className="h-4 w-4" />
                  <AlertDescription>Payment failed. Please try again or contact support.</AlertDescription>
                </>
              ) : (
                <>
                  <CircularProgress className="h-4 w-4 animate-spin" />
                  <AlertDescription>
                    Waiting for Airtel Money confirmation. Please complete the payment on your phone.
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
                    <span className="text-sm font-medium">{formatCurrency(paymentStatus.amount, invoice.currency || "UGX")}</span>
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
                Make sure your phone number is registered with Airtel Money. You will receive a prompt to enter your PIN.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  placeholder="0712345678 or 256712345678"
                  value={formData.phone_number}
                  onChange={(e) => {
                    setFormData({ ...formData, phone_number: e.target.value });
                    setErrorMessage(null);
                  }}
                  disabled={initiateAirtelMutation.isPending}
                />
                <p className="text-xs text-muted-foreground">
                  Enter your Airtel Money registered phone number
                </p>
              </div>

              <div className="p-4 bg-muted rounded-lg">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Amount to pay:</span>
                  <span className="text-lg font-bold">{formatCurrency(balance, invoice.currency || "UGX")}</span>
                </div>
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
                onClick={handleSubmit}
                disabled={initiateAirtelMutation.isPending || !formData.phone_number.trim()}
              >
                {initiateAirtelMutation.isPending ? (
                  <>
                    <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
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

