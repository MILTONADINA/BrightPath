// Compatibility entry for the import worker. The shared guard now enforces
// INV-SEC-120 for every caller, without stacking a second deadline timer.
import { providerEgressGet as guardedGet } from '../finance/provider-egress.helper';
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

export function providerEgressGet(
  rawUrl: string,
  init: Parameters<typeof guardedGet>[1] & { deadlineMs: number },
  resolver: WebhookResolver = systemWebhookResolver,
  transport: EgressTransport = providerEgressTransport,
): Promise<Response> {
  return guardedGet(rawUrl, init, resolver, transport);
}
