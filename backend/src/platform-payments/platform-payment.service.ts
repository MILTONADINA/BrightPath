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
import { assertNotStranded, releaseFor } from './platform-payment-failure';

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
    if (row.binding) return this.settled(scope);
    // Refusals known with nothing sent never consume the claim.
    await provider.preflight(expected, phone);
    if (!(await this.ledger.claim(scope))) return this.settled(scope);
    let binding;
    try {
      binding = await provider.create(expected, phone);
    } catch (error) {
      const release = releaseFor(error);
      if (!release) return this.hold(scope);
      await this.ledger.release(scope, release.reason);
      return refuse(release.code);
    }
    // The provider holds a request from here on: nothing below may release.
    try {
      await this.ledger.bind(scope, binding, 'initiation');
    } catch (error) {
      return this.hold(scope, error);
    }
    return this.ledger.get(scope);
  }

  /** An unknown outcome keeps the claim. */
  private async hold(
    scope: PlatformPaymentScope,
    error?: unknown,
  ): Promise<never> {
    await this.ledger.append(scope, {
      status: 'indeterminate',
      eventId: 'initiation:unknown',
      fingerprint: fingerprint('initiation:unknown'),
    });
    if (
      error instanceof PlatformPaymentError &&
      /_REFERENCE_(IN_USE|HELD)$/.test(error.code)
    )
      throw error;
    return refuse('PROVIDER_OUTCOME_UNKNOWN');
  }

  async reconcile(scope: PlatformPaymentScope, providerId: string) {
    const provider = this.provider(providerId);
    const row = await this.ledger.get(scope);
    this.assertRecord(scope, row, provider);
    if (!row.binding) {
      if (row.released) return row;
      // The ledger decides again inside its own transaction: this read is old.
      if (row.status === 'pending' && row.claimed && !row.dispatchedAt)
        return this.ledger.releaseUndispatched(scope);
      assertNotStranded(row, this.runtime.now());
      const recovered = await provider.recover?.(row.expected);
      if (!recovered) return row;
      await this.ledger.bind(scope, recovered, 'initiation');
      return this.ledger.get(scope);
    }
    const observation = await provider.reconcile(row.expected, row.binding);
    await this.ledger.append(scope, observation);
    return this.settled(scope);
  }

  /** The current row, or the operator action if nothing else can settle it. */
  private async settled(scope: PlatformPaymentScope) {
    const current = await this.ledger.get(scope);
    assertNotStranded(current, this.runtime.now());
    return current;
  }

  /**
   * The operator action named by PLATFORM_PAYMENT_OPERATOR_ACTION_REQUIRED,
   * after checking the provider shows no payable request. The database refuses
   * it for a bound, recent or unsent attempt, or without actor and evidence.
   * The host admits who may call it; no route exists here.
   */
  async retireStranded(
    scope: PlatformPaymentScope,
    providerId: string,
    operator: { actorId: string; evidence: string },
  ) {
    const provider = this.provider(providerId);
    this.assertRecord(scope, await this.ledger.get(scope), provider);
    await this.ledger.release(scope, 'operator_no_intent', operator);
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
