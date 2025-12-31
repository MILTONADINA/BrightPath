import { useState } from 'react';
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import { PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface StripeCardFormProps {
  amount: number;
  onSuccess: () => void;
  onError: (error: string) => void;
}

export function StripeCardForm({ amount, onSuccess, onError }: StripeCardFormProps) {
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
          return_url: `${window.location.origin}/onboarding?payment=success`,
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
      <Alert className="border-green-200 bg-green-50">
        <CheckCircleIcon className="h-4 w-4 text-green-600" />
        <AlertDescription className="text-green-900">
          Payment successful! Redirecting...
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMessage && (
        <Alert variant="destructive">
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <div className="p-4 border rounded-lg bg-card">
        <PaymentElement />
      </div>

      <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
        <span className="text-sm text-muted-foreground">Amount to pay:</span>
        <span className="text-lg font-bold">{amount.toLocaleString()} KES</span>
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={!stripe || isProcessing}
      >
        {isProcessing ? (
          <>
            <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
            Processing Payment...
          </>
        ) : (
          `Pay ${amount.toLocaleString()} KES`
        )}
      </Button>

      <p className="text-xs text-center text-muted-foreground">
        Your payment is secured by Stripe. We never store your card details.
      </p>
    </form>
  );
}
