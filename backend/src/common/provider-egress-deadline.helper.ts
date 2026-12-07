import {
  providerEgressGet as guardedGet,
  type EgressRequestLike,
  type EgressTransport,
} from '../finance/provider-egress.helper';
import {
  providerEgressTransport,
  systemWebhookResolver,
  type WebhookResolver,
} from '../queues/provider-webhook-delivery.helper';

export { ProviderEgressRefusedError } from '../finance/provider-egress.helper';

export class ProviderEgressTimeoutError extends Error {
  constructor() {
    super('Provider request timed out');
    this.name = 'ProviderEgressTimeoutError';
  }
}

/** Adds a wall-clock bound without changing the guard or its pinned socket. */
export async function providerEgressGet(
  rawUrl: string,
  init: Parameters<typeof guardedGet>[1] & { deadlineMs: number },
  resolver: WebhookResolver = systemWebhookResolver,
  transport: EgressTransport = providerEgressTransport,
): Promise<Response> {
  let request: EgressRequestLike | undefined;
  let expired = false;
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      expired = true;
      const error = new ProviderEgressTimeoutError();
      reject(error);
      request?.destroy(error);
    }, init.deadlineMs);
    timer.unref();
  });
  try {
    return await Promise.race([
      guardedGet(rawUrl, init, resolver, (options, onResponse) => {
        // DNS may finish after the deadline; never open a late socket.
        if (expired) throw new ProviderEgressTimeoutError();
        request = transport(options, onResponse);
        return request;
      }),
      deadline,
    ]);
  } finally {
    clearTimeout(timer);
  }
}
