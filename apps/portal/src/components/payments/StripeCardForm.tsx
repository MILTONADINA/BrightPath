import { useState } from 'react';
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import { PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Box } from "@mui/material";
import { formatCurrency } from "@/lib/utils";

interface StripeCardFormProps {
  amount: number;
  /**
   * ISO-4217 unit of the PaymentIntent being confirmed. REQUIRED, because the
   * charge is raised in the INVOICE's currency (finance-gateway-stripe.service
   * derives it from `resolveChargeContext`) and this component used to print a
   * "KES" literal on all of them — a UGX or NGN payer was shown a Kenyan sum
   * they never agreed to.
   */
  currency: string;
  onSuccess: () => void;
  onError: (error: string) => void;
}

// Stripe's package currently carries a different ReactNode version than the
// portal. The runtime component contract is stable, so normalize it locally.
const StripePaymentElement = PaymentElement as unknown as React.ComponentType;

export function StripeCardForm({ amount, currency, onSuccess, onError }: StripeCardFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paymentComplete, setPaymentComplete] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      // Confirm the payment
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          // Preserve the payer's current fee/invoice route after 3DS or another
          // redirect-based authentication step.
          return_url: window.location.href,
        },
        redirect: 'if_required', // Only redirect if necessary (3D Secure)
      });

      if (error) {
        // Payment failed
        const message = error.message || 'Payment failed. Please try again.';
        setErrorMessage(message);
        onError(message);
        setIsProcessing(false);
      } else if (paymentIntent && paymentIntent.status === 'succeeded') {
        // Payment succeeded
        setPaymentComplete(true);
        setTimeout(() => {
          onSuccess();
        }, 1500);
      } else {
        // Payment requires additional action or is processing
        setErrorMessage('Payment is being processed. Please wait...');
        setIsProcessing(false);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An unexpected error occurred';
      setErrorMessage(message);
      onError(message);
      setIsProcessing(false);
    }
  };

  if (paymentComplete) {
    return (
      <Alert sx={{ bgcolor: 'success.light', border: 1, borderColor: 'success.light' }}>
        <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
        <AlertDescription>
          Payment successful! Redirecting...
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {errorMessage && (
        <Alert variant="destructive">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
        <StripePaymentElement />
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Amount to pay:</Box>
        <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{formatCurrency(amount, currency)}</Box>
      </Box>

      <Button
        type="submit"
        sx={{ width: '100%' }}
        disabled={!stripe || isProcessing}
      >
        {isProcessing ? (
          <>
            <CircularProgress size={16} sx={{ mr: 1 }} />
            Processing Payment...
          </>
        ) : (
          `Pay ${formatCurrency(amount, currency)}`
        )}
      </Button>

      <Box component="p" sx={{ fontSize: '0.75rem', textAlign: 'center', color: 'text.secondary' }}>
        Your payment is secured by Stripe. We never store your card details.
      </Box>
    </Box>
  );
}
