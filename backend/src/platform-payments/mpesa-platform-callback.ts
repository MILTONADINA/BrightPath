import type {
  PlatformPaymentBinding,
  PlatformPaymentLedger,
  PlatformPaymentRecord,
  PlatformPaymentRuntime,
  PlatformPaymentScope,
} from './platform-payment-contract';
import { MpesaPlatformPaymentAdapter } from './mpesa-platform-payment.adapter';
import { fingerprint, refuse } from './platform-payment-helper';
import {
  mpesaCallbackContradicts,
  mpesaCallbackReview,
} from './mpesa-platform-review';

export type MpesaCallbackDisposition =
  | 'received'
  | 'uncorrelated'
  | 'malformed_reference'
  | 'contradictory_reference'
  | 'reference_unverified'
  | 'accepted';
export interface MpesaCallbackReceipt {
  scope: PlatformPaymentScope | null;
  merchant: string;
  correlationDigest: string;
  bodyDigest: string;
  disposition: MpesaCallbackDisposition;
  at: string;
}
/** Closed callback control-plane port; scope comes only from durable dispatch. */
export interface MpesaCallbackStore {
  locate(
    merchant: string,
    correlationDigest: string,
  ): Promise<PlatformPaymentScope | null>;
  record(receipt: MpesaCallbackReceipt): Promise<void>;
}
export interface MpesaPlatformCallbackHandler {
  receive(
    raw: Buffer,
    signature?: string,
    correlation?: string,
  ): Promise<PlatformPaymentRecord>;
}

/** Unsigned bytes can trigger a query and hold an attempt, never verify money. */
export class MpesaPlatformCallbackIntake implements MpesaPlatformCallbackHandler {
  constructor(
    private readonly runtime: PlatformPaymentRuntime,
    private readonly adapter: MpesaPlatformPaymentAdapter,
    private readonly ledger: PlatformPaymentLedger,
    private readonly store: MpesaCallbackStore,
  ) {}

  async receive(raw: Buffer, signature?: string, correlation?: string) {
    if (this.runtime.mode !== 'practice') refuse('PROVIDER_NOT_CONFIGURED');
    this.adapter.authenticateCallback(signature);
    // Bound work before hashing/parsing. No raw callback, phone or credential is stored.
    if (raw.length > 65536 || (correlation?.length ?? 0) > 256)
      refuse('PLATFORM_PAYMENT_UNVERIFIED');
    const correlationDigest = fingerprint(correlation ?? '');
    const scope = await this.store.locate(
      this.adapter.merchant,
      correlationDigest,
    );
    const receipt = {
      scope,
      merchant: this.adapter.merchant,
      correlationDigest,
      bodyDigest: fingerprint(raw),
      at: this.runtime.now().toISOString(),
    };
    const record = (disposition: MpesaCallbackDisposition) =>
      this.store.record({ ...receipt, disposition });
    await record('received');
    if (!scope) {
      await record('uncorrelated');
      return refuse('PLATFORM_PAYMENT_CALLBACK_UNCORRELATED');
    }
    const row = await this.ledger.get(scope);
    if (row.provider !== 'mpesa' || row.merchant !== this.adapter.merchant)
      refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    let binding: PlatformPaymentBinding;
    try {
      const hint = this.adapter.callback(raw, signature);
      binding = {
        providerRef: hint.providerRef,
        merchantRequestId: hint.merchantRequestId,
      };
      if (
        ![binding.providerRef, binding.merchantRequestId].every((value) =>
          /^[A-Za-z0-9_-]{1,256}$/.test(value),
        )
      )
        refuse('PLATFORM_PAYMENT_UNVERIFIED');
    } catch {
      await record('malformed_reference');
      return refuse('PLATFORM_PAYMENT_UNVERIFIED');
    }
    if (
      row.binding &&
      (row.binding.providerRef !== binding.providerRef ||
        row.binding.merchantRequestId !== binding.merchantRequestId)
    ) {
      await record('contradictory_reference');
      return refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    }
    try {
      const review = mpesaCallbackReview(raw, row.expected);
      // The reason is part of the event identity: a new one is never deduped.
      const hold = async (mpesa: typeof review) => {
        if (!Object.keys(mpesa).length) return;
        await this.ledger.append(scope, {
          status: 'indeterminate',
          eventId: `mpesa-review:${receipt.bodyDigest}:${mpesa.reason ?? 'receipt'}`,
          fingerprint: receipt.bodyDigest,
          mpesa,
        });
      };
      // A stored, matching reference lets the hold land before any query.
      if (row.binding) await hold(review);
      // Verify references before repair; settlement uses a fresh authenticated query.
      await this.adapter.verifyReference(binding);
      await this.ledger.bind(scope, binding, 'callback');
      if (!row.binding) await hold(review);
      const observation = await this.adapter.reconcile(row.expected, binding);
      if (!review.reason && mpesaCallbackContradicts(raw, observation))
        await hold({ ...review, reason: 'callback_query_mismatch' });
      await this.ledger.append(scope, observation);
    } catch (error) {
      await record('reference_unverified');
      throw error;
    }
    await record('accepted');
    return this.ledger.get(scope);
  }
}
