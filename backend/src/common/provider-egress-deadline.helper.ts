// Compatibility entry for the import worker. The shared guard now enforces
// INV-SEC-120 for every caller, without stacking a second deadline timer.
import {
  providerEgressGet as guardedGet,
  ProviderEgressTimeoutError,
} from '../finance/provider-egress.helper';
import {
  providerEgressTransport,
  systemWebhookResolver,
  type WebhookResolver,
} from '../queues/provider-webhook-delivery.helper';
import type { EgressTransport } from '../finance/provider-egress.helper';

export {
  ProviderEgressRefusedError,
  ProviderEgressTimeoutError,
} from '../finance/provider-egress.helper';

/** Bound DNS and a buffered provider operation; abort its transport on expiry. */
export async function withProviderEgressDeadline<T>(
  deadlineMs: number,
  operation: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      const error = new ProviderEgressTimeoutError();
      reject(error);
      controller.abort(error);
    }, deadlineMs);
    timer.unref();
  });
  try {
    return await Promise.race([operation(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/** Reuse the shared GET deadline and pinned transport without a second timer. */
export function providerEgressGet(
  rawUrl: string,
  init: Parameters<typeof guardedGet>[1] & { deadlineMs: number },
  resolver: WebhookResolver = systemWebhookResolver,
  transport: EgressTransport = providerEgressTransport,
): Promise<Response> {
  return guardedGet(rawUrl, init, resolver, transport);
}
