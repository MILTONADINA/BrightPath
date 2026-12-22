import type {
  PlatformPaymentExpected,
  PlatformPaymentQuotePort,
  PlatformPaymentRuntime,
} from './platform-payment-contract';
import type { PlatformPaymentJournalPort } from './platform-payment-ledger';
import { refuse } from './platform-payment-helper';

/** Share the existing SaaS reservation; never reserve again under a new id. */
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
    await this.journal.transact(expected, (events) => {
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
    });
    return stored;
  }
}
