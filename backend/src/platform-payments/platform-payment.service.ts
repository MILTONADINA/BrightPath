import type {
  PlatformPaymentLedger,
  PlatformPaymentProvider,
  PlatformPaymentQuotePort,
  PlatformPaymentRecord,
  PlatformPaymentRuntime,
  PlatformPaymentScope,
} from './platform-payment-contract';
import type { MpesaPlatformCallbackHandler } from './mpesa-platform-callback';
import {
  fingerprint,
  PlatformPaymentError,
  refuse,
  validateExpected,
} from './platform-payment-helper';

/** Dormant practice coordinator; registering it alone enables no HTTP route. */
export class PlatformPaymentService {
  constructor(
    private readonly runtime: PlatformPaymentRuntime,
    private readonly providers: readonly PlatformPaymentProvider[],
    private readonly quotes: PlatformPaymentQuotePort,
    private readonly ledger: PlatformPaymentLedger,
    private readonly mpesaCallbacks?: MpesaPlatformCallbackHandler,
  ) {}

  async collect(
    scope: PlatformPaymentScope,
    providerId: string,
    phone?: string,
  ) {
    const provider = this.provider(providerId);
    const expected = await this.quotes.load(scope);
    this.assertScope(scope, expected);
    validateExpected(expected);
    if (
      (expected.country === 'KE' && provider.id !== 'mpesa') ||
      (expected.country !== 'KE' && provider.id !== 'stripe')
    )
      refuse('PLATFORM_PAYMENT_PROVIDER_MISMATCH');
    const row = await this.ledger.reserve(
      expected,
      provider.id,
      provider.merchant,
    );
    this.assertRecord(scope, row, provider);
    if (row.binding) return this.ledger.get(scope);
    // Refusals known with nothing sent never consume the claim.
    await provider.preflight(expected, phone);
    if (!(await this.ledger.claim(scope))) return this.ledger.get(scope);
    try {
      const binding = await provider.create(expected, phone);
      await this.ledger.bind(scope, binding, 'initiation');
    } catch (error) {
      await this.ledger.append(scope, {
        status: 'indeterminate',
        eventId: 'initiation:unknown',
        fingerprint: fingerprint('initiation:unknown'),
      });
      // Even a definite rejection is conservatively non-repeatable here; the
      // existing subscription service owns retirement/recovery of its attempt.
      if (
        error instanceof PlatformPaymentError &&
        error.code === 'PLATFORM_PAYMENT_REFERENCE_IN_USE'
      )
        throw error;
      refuse('PROVIDER_OUTCOME_UNKNOWN');
    }
    return this.ledger.get(scope);
  }

  async reconcile(scope: PlatformPaymentScope, providerId: string) {
    const provider = this.provider(providerId);
    const row = await this.ledger.get(scope);
    this.assertRecord(scope, row, provider);
    if (!row.binding) {
      const recovered = await provider.recover?.(row.expected);
      if (!recovered) return row;
      await this.ledger.bind(scope, recovered, 'initiation');
      return this.ledger.get(scope);
    }
    const observation = await provider.reconcile(row.expected, row.binding);
    await this.ledger.append(scope, observation);
    return this.ledger.get(scope);
  }

  async callback(
    providerId: string,
    raw: Buffer,
    signature?: string,
    correlation?: string,
  ) {
    const provider = this.provider(providerId);
    if (provider.id === 'mpesa') {
      if (!this.mpesaCallbacks) return refuse('PROVIDER_NOT_CONFIGURED');
      return this.mpesaCallbacks.receive(raw, signature, correlation);
    }
    const hint = provider.callback(raw, signature);
    const row = await this.ledger.locate(provider.id, provider.merchant, hint);
    const scope = row.expected;
    this.assertRecord(scope, row, provider);
    if (
      !row.binding ||
      row.binding.providerRef !== hint.providerRef ||
      row.binding.merchantRequestId !== hint.merchantRequestId
    )
      refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    // Always query current authoritative state: callbacks may be stale or
    // unsigned (Daraja), and a redirect is never an input to this method.
    const observation = await provider.reconcile(row.expected, row.binding);
    await this.ledger.append(
      scope,
      hint.evidence === 'signed_callback'
        ? {
            ...observation,
            eventId: hint.eventId,
            fingerprint: hint.fingerprint,
          }
        : observation,
    );
    return this.ledger.get(scope);
  }

  private provider(id: string) {
    if (this.runtime.mode !== 'practice') refuse('PROVIDER_NOT_CONFIGURED');
    const matches = this.providers.filter((p) => p.id === id);
    if (matches.length !== 1) return refuse('PROVIDER_NOT_CONFIGURED');
    matches[0].assertConfigured();
    return matches[0];
  }

  private assertScope(
    scope: PlatformPaymentScope,
    expected: PlatformPaymentScope,
  ) {
    if (
      scope.tenantId !== expected.tenantId ||
      scope.schoolId !== expected.schoolId ||
      scope.paymentId !== expected.paymentId
    )
      refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
  }

  private assertRecord(
    scope: PlatformPaymentScope,
    row: PlatformPaymentRecord,
    provider: PlatformPaymentProvider,
  ) {
    this.assertScope(scope, row.expected);
    if (row.provider !== provider.id || row.merchant !== provider.merchant)
      refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
  }
}
