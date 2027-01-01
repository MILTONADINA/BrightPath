import type { SubscriptionStripePaymentService } from '../finance/subscription-stripe-payment.service';
import type { SubscriptionMpesaPaymentService } from '../finance/subscription-mpesa-payment.service';

export type PlatformPaymentStatus =
  'pending' | 'paid' | 'failed' | 'indeterminate' | 'quarantined';

/** Obtained from the server's quote/invoice/reservation store, never a browser. */
export interface PlatformPaymentExpected {
  paymentId: string;
  tenantId: string;
  schoolId: string;
  invoiceId: string;
  quoteId: string;
  country: string;
  currency: 'USD' | 'KES';
  amountMinor: string;
}

export interface PlatformPaymentScope {
  paymentId: string;
  tenantId: string;
  schoolId: string;
}

/** Re-read the immutable school quote and the platform's own reservation. */
export interface PlatformPaymentQuotePort {
  load(scope: PlatformPaymentScope): Promise<PlatformPaymentExpected>;
  /** Refuses QUOTE_STALE once less than this payment's amount is still due. */
  assertOutstanding(scope: PlatformPaymentScope): Promise<void>;
}

export interface PlatformPaymentBinding {
  providerRef: string;
  merchantRequestId: string;
}

export interface PlatformPaymentHint extends PlatformPaymentBinding {
  evidence: 'signed_callback' | 'query_only';
  eventId: string;
  fingerprint: string;
  /** The payment a provider-signed event names, when it names one. */
  signedFor?: { tenantId: string; paymentId: string };
}

export interface PlatformPaymentObservation {
  status: PlatformPaymentStatus;
  eventId: string;
  fingerprint: string;
  /** The provider's outcome while the payment was held; never authority. */
  reportedStatus?: 'paid' | 'failed';
  /** The provider's report differs from the quote: a reconciliation record. */
  mismatch?: 'amount_mismatch' | 'currency_mismatch' | 'over_outstanding';
  /** Reference/review facts only; never independent payment authority. */
  mpesa?: {
    reason?: string;
    receipt?: string;
    provenance?: 'provider_reported_unverified';
  };
}

export interface PlatformPaymentRecord {
  expected: PlatformPaymentExpected;
  provider: string;
  merchant: string;
  binding: PlatformPaymentBinding | null;
  status: PlatformPaymentStatus;
  reconciliationRequired?: boolean;
  /** The reference came from a callback, not yet from the initiation reply. */
  referenceUnconfirmed?: boolean;
  claimed?: boolean;
  claimedAt?: string;
  /** Set on a paid read: what the settlement port answered. */
  settlement?: PlatformSettlementState;
  dispatchedAt?: string;
  /** The attempt was given up and its reservation retired. */
  released?: PlatformPaymentReleaseReason;
}

/** Why an attempt that collected nothing was given up. */
export type PlatformPaymentReleaseReason =
  | 'never_dispatched'
  | 'not_sent'
  | 'rejected'
  | 'stale_quote'
  | 'terminal_failure'
  | 'operator_no_intent'
  | 'cancelled';

export interface PlatformPaymentProvider {
  readonly id: string;
  readonly merchant: string;
  assertConfigured(): void;
  /** Every refusal that can be known with nothing sent; runs before the claim. */
  preflight(expected: PlatformPaymentExpected, phone?: string): Promise<void>;
  create(
    expected: PlatformPaymentExpected,
    phone?: string,
  ): Promise<PlatformPaymentBinding>;
  callback(raw: Buffer, signature?: string): PlatformPaymentHint;
  /** Optional provider-guaranteed same-intent recovery, never a fresh intent. */
  recover?(
    expected: PlatformPaymentExpected,
  ): Promise<PlatformPaymentBinding | null>;
  reconcile(
    expected: PlatformPaymentExpected,
    binding: PlatformPaymentBinding,
  ): Promise<PlatformPaymentObservation>;
}

/**
 * Integration-owned durable port. No in-memory production fallback.
 * reserve compares ALL immutable fields; claim is a persistent single winner.
 * append atomically deduplicates event/body/outcome and appends the audit fact;
 * paid never regresses, and captured money after failure is quarantined.
 * A repeated event id with a changed fingerprint must be refused, not replaced.
 * Reads and writes require tenant + school + payment predicates. locate is a
 * provider-control-plane read after authentication, never a tenant-facing read.
 */
export interface PlatformPaymentLedger {
  reserve(
    expected: PlatformPaymentExpected,
    provider: string,
    merchant: string,
  ): Promise<PlatformPaymentRecord>;
  get(scope: PlatformPaymentScope): Promise<PlatformPaymentRecord>;
  locate(
    provider: string,
    merchant: string,
    hint: PlatformPaymentHint,
  ): Promise<PlatformPaymentRecord>;
  /** A given-up attempt that never bound, named by a provider-signed event. */
  locateLost(
    provider: string,
    merchant: string,
    hint: PlatformPaymentHint,
  ): Promise<PlatformPaymentRecord | null>;
  claim(scope: PlatformPaymentScope): Promise<boolean>;
  /**
   * Gives up a claim only if nothing was ever dispatched, bound or observed,
   * decided and written in one transaction. Returns the row either way.
   */
  releaseUndispatched(
    scope: PlatformPaymentScope,
  ): Promise<PlatformPaymentRecord>;
  /** Journals the release and retires the reservation in one transaction. */
  release(
    scope: PlatformPaymentScope,
    reason: PlatformPaymentReleaseReason,
    operator?: { actorId: string; evidence: string },
  ): Promise<void>;
  bind(
    scope: PlatformPaymentScope,
    binding: PlatformPaymentBinding,
    source: 'initiation' | 'callback',
  ): Promise<void>;
  append(
    scope: PlatformPaymentScope,
    observation: PlatformPaymentObservation,
  ): Promise<void>;
}

/** Host must enforce an absolute deadline including response-body consumption. */
export interface PlatformPaymentTransport {
  request(input: {
    method: 'GET' | 'POST';
    url: string;
    headers: Record<string, string>;
    body?: string;
    timeoutMs: number;
  }): Promise<{ status: number; body: unknown }>;
}

export interface PlatformPaymentRuntime {
  mode: 'practice' | 'release';
  now(): Date;
}

// Reuse the existing durable collection/reservation services, not fee gateways.
export type StripePlatformInitiation = {
  recover?(expected: PlatformPaymentExpected): Promise<PlatformPaymentBinding>;
  initiate(
    tenantId: string,
    invoiceId: string,
    expected?: PlatformPaymentExpected,
  ): ReturnType<SubscriptionStripePaymentService['initiate']>;
  /** Must bind the real service to this exact immutable sandbox custody. */
  assertSandbox(custody: { merchant: string; secretKey: string }): boolean;
};
export type MpesaPlatformInitiation = {
  initiate(
    tenantId: string,
    invoiceId: string,
    phone: string,
    expected?: PlatformPaymentExpected,
  ): ReturnType<SubscriptionMpesaPaymentService['initiate']>;
  /** Generic school-fee environment credentials must never satisfy this port. */
  assertSandbox(custody: {
    shortcode: string;
    consumerKey: string;
    consumerSecret: string;
    passkey: string;
    environment: 'sandbox' | 'production';
    callbackUrl: string;
    callbackSecret: string;
  }): boolean;
};

export type PlatformSettlementState =
  'settled' | 'refund_required' | 'unsettled';

/**
 * Puts a paid platform payment on its invoice. Bound outside this folder,
 * because settlement writes the school's subscription ledger. The scope is the
 * only input: reference, amount and currency are read from the journal.
 */
export interface PlatformSettlementPort {
  settle(scope: PlatformPaymentScope): Promise<PlatformSettlementState>;
}
