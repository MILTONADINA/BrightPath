import React from 'react';
import { Elements } from '@stripe/react-stripe-js';
import { loadStripe, StripeElementsOptions } from '@stripe/stripe-js';

interface StripeProviderProps {
  children: React.ReactNode;
  clientSecret: string;
  publishableKey: string;
}

const StripeElements = Elements as unknown as React.ComponentType<{
  stripe: ReturnType<typeof loadStripe>;
  options: StripeElementsOptions;
  children: React.ReactNode;
}>;

const stripePromises = new Map<string, ReturnType<typeof loadStripe>>();

function stripeForKey(publishableKey: string) {
  const cached = stripePromises.get(publishableKey);
  if (cached) return cached;
  const stripe = loadStripe(publishableKey);
  stripePromises.set(publishableKey, stripe);
  return stripe;
}

export function StripeProvider({ children, clientSecret, publishableKey }: StripeProviderProps) {
  const stripePromise = stripeForKey(publishableKey);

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
    <StripeElements stripe={stripePromise} options={options}>
      {children}
    </StripeElements>
  );
}
