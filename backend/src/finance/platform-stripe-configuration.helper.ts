export type PlatformStripeConfiguration = {
  secretKey: string;
  publishableKey: string;
  livemode: boolean;
};

type StripeEnvironment = {
  STRIPE_SECRET_KEY?: string;
  STRIPE_PUBLISHABLE_KEY?: string;
};

function keyMode(value: string, kind: 'sk' | 'pk'): 'test' | 'live' | null {
  const match = new RegExp(`^${kind}_(test|live)_\\S+$`).exec(value);
  return match?.[1] === 'test' || match?.[1] === 'live' ? match[1] : null;
}

/**
 * A platform subscription intent and the browser that confirms it must use
 * one complete, mode-consistent Stripe configuration. Returning null keeps
 * both the public capability endpoint and the money reservation fail-closed.
 */
export function resolvePlatformStripeConfiguration(
  environment: StripeEnvironment,
): PlatformStripeConfiguration | null {
  const secretKey = environment.STRIPE_SECRET_KEY?.trim() ?? '';
  const publishableKey = environment.STRIPE_PUBLISHABLE_KEY?.trim() ?? '';
  const secretMode = keyMode(secretKey, 'sk');
  const publishableMode = keyMode(publishableKey, 'pk');
  if (!secretMode || !publishableMode || secretMode !== publishableMode) {
    return null;
  }
  return {
    secretKey,
    publishableKey,
    livemode: secretMode === 'live',
  };
}
