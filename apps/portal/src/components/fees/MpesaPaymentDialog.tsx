import { useState, useEffect, useRef } from "react";
import { defaultMpesaAmount, resolveMpesaAmount } from "./mpesa-amount";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import InfoIcon from "@mui/icons-material/Info";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useInitiateMpesaPayment, usePaymentStatus } from "@/hooks/useMpesa";
import { gatewayPaymentUnavailableMessage } from "@/lib/payments/gateway-payment-eligibility";
import { MpesaPaymentStatusDisplay } from "./MpesaPaymentStatus";
import { ErrorDisplay } from "@/components/error/ErrorDisplay";
import { useToast } from "@/hooks/useToast";

interface MpesaPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: { id: string; currency?: string | null };
  balance: string;
}

export function MpesaPaymentDialog({ open, onOpenChange, invoice, balance }: MpesaPaymentDialogProps) {
  const { t } = useTranslation('payments');
  const [formData, setFormData] = useState({
    phone_number: "",
    amount: defaultMpesaAmount(balance)
  });
  const [lastPaymentId, setLastPaymentId] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<unknown>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();

  const initiateMpesaMutation = useInitiateMpesaPayment();
  const { data: paymentStatus, isLoading: isCheckingStatus } = usePaymentStatus(lastPaymentId);
  const unavailableMessage = gatewayPaymentUnavailableMessage('mpesa', balance, invoice.currency);

  // Handle payment timeout (30 seconds). Armed once per payment — the timer is
  // stored in a ref (not state) so re-renders don't perpetually rearm it.
  useEffect(() => {
    if (lastPaymentId && !paymentStatus) {
      const timeout = setTimeout(() => {
        setPaymentError(new Error("PAYMENT_TIMEOUT"));
        toast({
          title: t('mpesa.error.timeout_title'),
          description: t('mpesa.error.timeout_description'),
          variant: "destructive",
        });
      }, 30000); // 30 seconds
      timeoutRef.current = timeout;
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [lastPaymentId, paymentStatus, toast, t]);

  // Clear timeout when payment completes
  useEffect(() => {
    if (paymentStatus?.status === "completed" || paymentStatus?.status === "failed") {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      setPaymentError(null);
    }
  }, [paymentStatus]);

  const handleSubmit = async () => {
    // Validate phone number
    const phoneInput = formData.phone_number.replace(/\s/g, "");
    if (!phoneInput || phoneInput.length < 9) {
      setPaymentError(new Error(t('mpesa.error.invalid_phone_format')));
      toast({
        title: t('mpesa.error.invalid_phone_title'),
        description: t('mpesa.error.invalid_phone_description'),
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

    // Whole KES only — see mpesa-amount.ts. The endpoint is @IsInt() @Min(1).
    const amount = resolveMpesaAmount(formData.amount, balance, (description) => {
      setPaymentError(new Error(t('mpesa.error.invalid_amount_format')));
      toast({
        title: t('mpesa.error.invalid_amount_title'),
        description,
        variant: "destructive",
      });
    });
    if (amount === null) return;

    setPaymentError(null);

    try {
      const result = await initiateMpesaMutation.mutateAsync({
        invoiceId: invoice.id,
        phoneNumber: phone,
        amount,
      });

      if (result.paymentId) {
        setLastPaymentId(result.paymentId);
      } else {
        setPaymentError(new Error(t('mpesa.error.initiation_failed')));
      }
    } catch (error: unknown) {
      setPaymentError(error);
      const errorMessage = error instanceof Error ? error.message : String(error);

      // Check for specific error types
      if (errorMessage.includes("insufficient funds") || errorMessage.includes("balance too low")) {
        toast({
          title: t('mpesa.error.insufficient_funds_title'),
          description: t('mpesa.error.insufficient_funds_description'),
          variant: "destructive",
        });
      } else if (errorMessage.includes("timeout") || errorMessage.includes("timed out")) {
        toast({
          title: t('mpesa.error.timeout_title'),
          description: t('mpesa.error.timeout_description_retry'),
          variant: "destructive",
        });
      } else if (errorMessage.includes("unavailable") || errorMessage.includes("service down")) {
        toast({
          title: t('mpesa.error.service_unavailable_title'),
          description: t('mpesa.error.service_unavailable_description'),
          variant: "destructive",
        });
      } else {
        toast({
          title: t('mpesa.error.generic_title'),
          description: t('mpesa.error.generic_description'),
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
    setFormData({ phone_number: "", amount: defaultMpesaAmount(balance) });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: 'md' } }} data-testid="mpesa-payment-dialog">
        <DialogHeader>
          <DialogTitle>{t('mpesa.dialog_title')}</DialogTitle>
          <DialogDescription>
            {lastPaymentId ? (
              t('mpesa.waiting_confirmation')
            ) : (
              t('mpesa.dialog_description')
            )}
          </DialogDescription>
        </DialogHeader>

        {paymentError != null && (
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
          <MpesaPaymentStatusDisplay
            paymentStatus={paymentStatus ?? undefined}
            isCheckingStatus={isCheckingStatus}
            lastPaymentId={lastPaymentId}
            phoneNumber={formData.phone_number}
          />
        ) : (
          <>
            <Alert>
              <InfoIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                {unavailableMessage ?? t('mpesa.phone_registration_hint')}
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="phone">{t('mpesa.phone_label')}</Label>
                <Input
                  id="phone"
                  aria-label="Phone Number"
                  data-testid="phone-number-input"
                  placeholder="0712345678 or 254712345678"
                  value={formData.phone_number}
                  onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                  disabled={!!unavailableMessage}
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="amount">{t('mpesa.amount_label')}</Label>
                <Input
                  id="amount"
                  aria-label="Amount"
                  data-testid="amount-input"
                  type="number"
                  step="1"
                  min="1"
                  placeholder="0"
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
                {t('mpesa.close')}
              </Button>
              {paymentStatus?.status === "completed" && (
                <Button onClick={handleClose}>
                  <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  {t('mpesa.done')}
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
                  {t('mpesa.try_again')}
                </Button>
              )}
            </>
          ) : (
            <>
              <Button variant="outline" onClick={handleClose}>
                {t('mpesa.cancel')}
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={initiateMpesaMutation.isPending || !!unavailableMessage}
                aria-label="Send M-Pesa Prompt"
                data-testid="send-mpesa-prompt-button"
              >
                {initiateMpesaMutation.isPending ? (
                  <>
                    <CircularProgress sx={{ mr: 1, height: 16, width: 16 }} />
                    {t('mpesa.sending')}
                  </>
                ) : (
                  t('mpesa.send_prompt')
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
