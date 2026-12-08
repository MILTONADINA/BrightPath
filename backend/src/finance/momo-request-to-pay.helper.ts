import axios from 'axios';
import { Prisma } from '@prisma/client';
import { currencyFractionDigits } from './payment-plan-money.helper';
import {
  ProviderEgressTimeoutError,
  vetProviderEgress,
  type VettedProviderEgress,
} from './provider-egress.helper';

/** Result of FinanceMomoService.initiate. */
export type MoMoResult = {
  success: boolean;
  transaction_id?: string;
  paymentId?: string;
  error_message?: string;
  status: 'pending' | 'completed' | 'failed';
};

export type MomoRequestToPayArgs = {
  collectionUrl: string;
  apiKey: string;
  subscriptionKey?: string;
  amount: string;
  currency: string;
  phone: string;
  reference: string;
};

export function momoRequestToPayArgs(
  config: Record<string, unknown>,
  request: {
    amount: string;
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

/** Provider rails that settle only whole currency units must never be rounded. */
export function isValidMomoSettlementAmount(
  gateway: 'mtn' | 'airtel',
  currency: string,
  amount: string,
): boolean {
  const wholeUnitRail =
    (gateway === 'airtel' && currency === 'KES') ||
    currencyFractionDigits(currency) === 0;
  if (!wholeUnitRail) return true;
  try {
    return new Prisma.Decimal(amount).isInteger();
  } catch {
    return false;
  }
}

export function invalidMomoSettlementAmountResult() {
  return {
    success: false as const,
    status: 'failed' as const,
    error_message:
      'This mobile-money rail accepts whole currency units only; choose a whole amount or another payment method',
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
  // INV-SEC-081: the tenant-supplied collection_url is vetted (every DNS
  // answer public) BEFORE anything is sent, so a refusal is a definite
  // failure. The request is pinned to the vetted address, bypasses any env
  // proxy and never follows a redirect (a 3xx surfaces as a rejection).
  // CTO-EGRESS-CONNTEST-BUDGET-001: the declared 15 s is ONE budget,
  // starting before DNS, not a fresh idle timeout after DNS completes.
  const controller = new AbortController();
  let egress: VettedProviderEgress | undefined;
  let attempted = false;
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      const error = new ProviderEgressTimeoutError();
      reject(error);
      controller.abort(error);
      egress?.agent.destroy();
    }, 15000);
    timer.unref();
  });
  const send = async () => {
    egress = await vetProviderEgress(args.collectionUrl);
    // DNS is not cancellable. A late answer must not send a payment.
    if (controller.signal.aborted) {
      egress.agent.destroy();
      controller.signal.throwIfAborted();
    }
    attempted = true;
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
        signal: controller.signal,
        maxRedirects: 0,
        proxy: false,
        httpsAgent: egress.agent,
      },
    );
    return {
      ...(res.data as { transactionId?: string; reference?: string }),
      providerOutcome: 'accepted' as const,
    };
  };
  try {
    return await Promise.race([send(), deadline]);
  } catch (error) {
    // Once axios has attempted the POST, no-response transport failures cannot
    // prove rejection. Return the stable externalId so the caller persists the
    // webhook-reconcilable pending row and retains its invoice reservation.
    if (attempted && error instanceof ProviderEgressTimeoutError) {
      return { reference: args.reference, providerOutcome: 'unknown' };
    }
    if (attempted && axios.isAxiosError(error)) {
      const status = error.response?.status;
      if (!status || status >= 500) {
        return { reference: args.reference, providerOutcome: 'unknown' };
      }
    }
    throw error;
  } finally {
    clearTimeout(timer);
    egress?.agent.destroy();
  }
}
