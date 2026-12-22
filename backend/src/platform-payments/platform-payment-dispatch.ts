import type {
  PlatformPaymentExpected,
  PlatformPaymentQuotePort,
  PlatformPaymentRuntime,
} from './platform-payment-contract';
import type { PlatformPaymentJournalPort } from './platform-payment-ledger';
import { PlatformPaymentError, refuse } from './platform-payment-helper';
import { beforeSend, PlatformPaymentNotSent } from './platform-payment-failure';

/** Send under the platform's own SaaS reservation; never a second id for it. */
export class PlatformSandboxDispatch {
  constructor(
    private readonly runtime: PlatformPaymentRuntime,
    private readonly quotes: PlatformPaymentQuotePort,
    private readonly journal: PlatformPaymentJournalPort,
  ) {}

  async take(
    tenantId: string,
    invoiceId: string,
    expected?: PlatformPaymentExpected,
    callbackDigest?: string,
  ) {
    const stored = await beforeSend(() =>
      this.load(tenantId, invoiceId, expected),
    );
    await this.journal
      .transact(stored, (events) => {
        if (
          !events.some((e) => e.kind === 'claimed') ||
          events.some((e) => e.kind === 'dispatched')
        )
          refuse('PROVIDER_OUTCOME_UNKNOWN');
        return {
          entries: [
            {
              kind: 'dispatched',
              ...(callbackDigest ? { callbackDigest } : {}),
              actor: 'server',
              at: this.runtime.now().toISOString(),
            },
          ],
          value: undefined,
        };
      })
      .catch((error: unknown) => {
        // Another send may be under way: that outcome is not ours to release.
        if (
          error instanceof PlatformPaymentError &&
          error.code === 'PROVIDER_OUTCOME_UNKNOWN'
        )
          throw error;
        throw new PlatformPaymentNotSent(error);
      });
    return stored;
  }

  private async load(
    tenantId: string,
    invoiceId: string,
    expected?: PlatformPaymentExpected,
  ) {
    if (this.runtime.mode !== 'practice') refuse('PROVIDER_NOT_CONFIGURED');
    if (
      !expected ||
      tenantId !== expected.tenantId ||
      invoiceId !== expected.invoiceId
    )
      return refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    const stored = await this.quotes.load(expected);
    if (
      Object.keys(expected).some(
        (field) =>
          stored[field as keyof PlatformPaymentExpected] !==
          expected[field as keyof PlatformPaymentExpected],
      )
    )
      refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    return stored;
  }
}
