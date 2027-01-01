import type {
  PlatformPaymentLedger,
  PlatformPaymentProvider,
  PlatformPaymentQuotePort,
  PlatformPaymentRuntime,
  PlatformPaymentScope,
  PlatformSettlementPort,
} from './platform-payment-contract';
import type { MpesaPlatformCallbackHandler } from './mpesa-platform-callback';
import {
  fingerprint,
  PlatformPaymentError,
  refuse,
  validateExpected,
} from './platform-payment-helper';
import { assertNotStranded, releaseFor } from './platform-payment-failure';
import {
  cancelUnclaimed,
  retireUnanswered,
  type PlatformPaymentOperator,
} from './platform-payment-operator';
import { holdLateSuccess, reconcileUnbound } from './platform-payment-recovery';
import { assertRecord, assertScope } from './platform-payment-scope';
import { settlePaid, UNBOUND_SETTLEMENT } from './platform-payment-settlement';

/** Practice coordinator; its routes are catalogued DISABLED. */
export class PlatformPaymentService {
  constructor(
    private readonly runtime: PlatformPaymentRuntime,
    private readonly providers: readonly PlatformPaymentProvider[],
    private readonly quotes: PlatformPaymentQuotePort,
    private readonly ledger: PlatformPaymentLedger,
    private readonly mpesaCallbacks?: MpesaPlatformCallbackHandler,
    private readonly settlement: PlatformSettlementPort = UNBOUND_SETTLEMENT,
  ) {}

  async collect(
    scope: PlatformPaymentScope,
    providerId: string,
    phone?: string,
  ) {
    const provider = this.provider(providerId);
    const expected = await this.quotes.load(scope);
    assertScope(scope, expected);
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
    assertRecord(scope, row, provider);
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
    return this.settled(scope);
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
    assertRecord(scope, row, provider);
    if (!row.binding)
      return reconcileUnbound(this.runtime, this.ledger, provider, scope, row);
    const observation = await provider.reconcile(row.expected, row.binding);
    await this.ledger.append(scope, observation);
    return this.settled(scope);
  }

  /** The current row, or the operator action if nothing else can settle it. */
  private async settled(scope: PlatformPaymentScope) {
    const current = await this.ledger.get(scope);
    assertNotStranded(current, this.runtime.now());
    return settlePaid(this.settlement, current);
  }

  /**
   * The operator action named by PLATFORM_PAYMENT_OPERATOR_ACTION_REQUIRED.
   * The database refuses it for a bound card, a recent or unsent attempt,
   * reported money, or without actor and evidence. The host admits who may
   * call it; no route exists here.
   */
  async retireStranded(
    scope: PlatformPaymentScope,
    providerId: string,
    operator: PlatformPaymentOperator,
  ) {
    const provider = this.provider(providerId);
    const port = this.settlement;
    return retireUnanswered(this.ledger, provider, scope, operator, port);
  }

  /** Withdraw a never-claimed reservation; the host admits who may call it. */
  async cancelReservation(
    scope: PlatformPaymentScope,
    providerId: string,
    operator: PlatformPaymentOperator,
  ) {
    const provider = this.provider(providerId);
    return cancelUnclaimed(this.ledger, this.quotes, provider, scope, operator);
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
      return settlePaid(
        this.settlement,
        await this.mpesaCallbacks.receive(raw, signature, correlation),
      );
    }
    const hint = provider.callback(raw, signature);
    const merchant = provider.merchant;
    const lost = await this.ledger.locateLost(provider.id, merchant, hint);
    if (lost) return holdLateSuccess(this.ledger, provider, lost, hint);
    const row = await this.ledger.locate(provider.id, provider.merchant, hint);
    const scope = row.expected;
    assertRecord(scope, row, provider);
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
    return settlePaid(this.settlement, await this.ledger.get(scope));
  }

  /** Refuses an unbound or unconfigured provider before anything is written. */
  requireProvider(id: string): void {
    this.provider(id);
  }

  private provider(id: string) {
    if (this.runtime.mode !== 'practice') refuse('PROVIDER_NOT_CONFIGURED');
    const matches = this.providers.filter((p) => p.id === id);
    if (matches.length !== 1) return refuse('PROVIDER_NOT_CONFIGURED');
    matches[0].assertConfigured();
    return matches[0];
  }
}
