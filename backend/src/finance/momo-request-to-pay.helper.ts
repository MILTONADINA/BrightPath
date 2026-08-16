import axios from 'axios';

export type MomoRequestToPayArgs = {
  collectionUrl: string;
  apiKey: string;
  subscriptionKey?: string;
  amount: number; // justified: validated invoice charge forwarded unchanged to the provider boundary
  currency: string;
  phone: string;
  reference: string;
};

export function momoRequestToPayArgs(
  config: Record<string, unknown>,
  request: {
    amount: number; // justified: validated invoice amount forwarded to the provider
    phone: string;
    reference: string;
  },
  currency: string,
): MomoRequestToPayArgs {
  return {
    collectionUrl: config.collection_url as string,
    apiKey: config.api_key as string,
    subscriptionKey: config.subscription_key as string | undefined,
    amount: request.amount,
    currency,
    phone: request.phone,
    reference: request.reference,
  };
}

function currencyCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(normalized) ? normalized : null;
}

/**
 * Accept only an explicitly configured provider settlement currency that
 * matches the tenant-scoped invoice. Missing/invalid values fail closed: the
 * service must never infer the denomination of a request that can move money.
 */
export function resolveMomoSettlementCurrency(
  config: Record<string, unknown>,
  invoiceCurrency: string,
): string | null {
  const configured = currencyCode(config.currency);
  return configured === currencyCode(invoiceCurrency) ? configured : null;
}

export function matchesMomoCurrency(
  storedCurrency: unknown,
  expectedCurrency: string,
): boolean {
  return currencyCode(storedCurrency) === expectedCurrency;
}

export function invalidMomoCurrencyResult() {
  return {
    success: false as const,
    status: 'failed' as const,
    error_message:
      'Gateway settlement currency is missing or does not match invoice currency',
  };
}

/** Contact an MTN/Airtel-compatible request-to-pay endpoint. */
export async function raiseMomoRequestToPay(
  args: MomoRequestToPayArgs,
): Promise<{
  transactionId?: string;
  reference?: string;
  providerOutcome: 'accepted' | 'unknown';
}> {
  try {
    const res = await axios.post(
      args.collectionUrl,
      {
        amount: args.amount,
        currency: args.currency,
        phone: args.phone,
        externalId: args.reference,
        payerMessage: 'Fee payment',
      },
      {
        headers: {
          Authorization: `Bearer ${args.apiKey}`,
          ...(args.subscriptionKey
            ? { 'Ocp-Apim-Subscription-Key': args.subscriptionKey }
            : {}),
        },
        timeout: 15000,
      },
    );
    return {
      ...(res.data as { transactionId?: string; reference?: string }),
      providerOutcome: 'accepted',
    };
  } catch (error) {
    // Once axios has attempted the POST, no-response transport failures cannot
    // prove rejection. Return the stable externalId so the caller persists the
    // webhook-reconcilable pending row and retains its invoice reservation.
    if (axios.isAxiosError(error) && !error.response) {
      return { reference: args.reference, providerOutcome: 'unknown' };
    }
    throw error;
  }
}
