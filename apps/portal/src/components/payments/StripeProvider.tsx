import React from 'react';
import { Elements } from '@stripe/react-stripe-js';
import { loadStripe, StripeElementsOptions } from '@stripe/stripe-js';

interface StripeProviderProps {
  children: React.ReactNode;
  clientSecret: string;
  publishableKey: string;
}

// This will be loaded once and cached
let stripePromise: ReturnType<typeof loadStripe> | null = null;

export function StripeProvider({ children, clientSecret, publishableKey }: StripeProviderProps) {
  // Initialize Stripe with the publishable key
  if (!stripePromise || stripePromise !== loadStripe(publishableKey)) {
    stripePromise = loadStripe(publishableKey);
  }

  const options: StripeElementsOptions = {
    clientSecret,
    appearance: {
      theme: 'stripe',
      variables: {
        colorPrimary: '#0066cc',
        colorBackground: '#ffffff',
        colorText: '#1a1a1a',
        colorDanger: '#dc2626',
        fontFamily: 'system-ui, sans-serif',
        borderRadius: '6px',
      },
    },
  };

  return (
    <Elements stripe={stripePromise} options={options}>
      {children}
    </Elements>
  );
}
