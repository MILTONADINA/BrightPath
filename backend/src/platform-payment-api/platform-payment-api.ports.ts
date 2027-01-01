import type {
  PlatformPaymentExpected,
  PlatformPaymentProvider,
  PlatformPaymentQuotePort,
  PlatformPaymentRuntime,
  PlatformPaymentScope,
} from '../platform-payments/platform-payment-contract';
import type {
  PlatformPaymentJournalEntry,
  PlatformPaymentJournalPort,
} from '../platform-payments/platform-payment-ledger';
import type {
  MpesaCallbackStore,
  MpesaPlatformCallbackHandler,
} from '../platform-payments/mpesa-platform-callback';
import type { PlatformPaymentExits } from './platform-payment-exits.ports';

/**
 * The host side of the platform payment path: where its rows live and which
 * provider is bound. It sits outside `platform-payments/`, which may not read
 * ambient configuration (INV-MONEY-271 boundary census).
 */
export const PLATFORM_PAYMENT_STORES = Symbol('PLATFORM_PAYMENT_STORES');
export const PLATFORM_PAYMENT_BINDING = Symbol('PLATFORM_PAYMENT_BINDING');

/** The server-held terms of one quote, found inside the caller's schools. */
export interface PlatformSchoolQuote {
  schoolId: string;
  country: string;
  currency: PlatformPaymentExpected['currency'];
  amountMinor: string;
}

/** The school predicate a caller's paying role rows give. */
export interface PlatformSchoolReach {
  tenantId: string;
  tenantWide: boolean;
  organizationIds: string[];
}

export interface PlatformPaymentAttention {
  paymentId: string;
  tenantId: string;
  schoolId: string;
}

export interface PlatformPaymentReads {
  /** Null when no quote of this tenant and these schools has the id. */
  schoolQuote(
    reach: PlatformSchoolReach,
    paymentId: string,
  ): Promise<PlatformSchoolQuote | null>;
  /** CONTROL_PLANE keyset page over attempted, unfinished payments. */
  attention(
    after: string | undefined,
    limit: number,
  ): Promise<PlatformPaymentAttention[]>;
  /** CONTROL_PLANE: paid in the journal and still pending on its marker. */
  unsettledPaid(limit: number): Promise<PlatformPaymentAttention[]>;
  /** The journal of exactly these payments; fails loudly past its ceiling. */
  journals(
    rows: readonly PlatformPaymentAttention[],
  ): Promise<Map<string, PlatformPaymentJournalEntry[]>>;
}

/** One open invoice of a school the caller may pay for. */
export interface PlatformBill {
  schoolId: string;
  schoolName: string;
  invoiceId: string;
  invoiceNumber: string;
  dueDate: string;
  currency: PlatformPaymentExpected['currency'];
  dueMinor: string;
  paymentId: string | null;
}

export interface PlatformPaymentBilling {
  bills(reach: PlatformSchoolReach): Promise<PlatformBill[]>;
  /** Null when the school is not one of the caller's. */
  publishQuote(
    reach: PlatformSchoolReach,
    schoolId: string,
    invoiceId: string,
  ): Promise<string | null>;
}

export interface PlatformPaymentStores {
  billing: PlatformPaymentBilling;
  exits: PlatformPaymentExits;
  quotes: PlatformPaymentQuotePort;
  journal: PlatformPaymentJournalPort;
  receipts: MpesaCallbackStore;
  reads: PlatformPaymentReads;
}

export interface PlatformCardCheckout {
  payment_intent_id: string;
  client_secret: string;
  publishable_key: string;
}

export interface PlatformPaymentProviders {
  runtime: PlatformPaymentRuntime;
  providers: readonly PlatformPaymentProvider[];
  mpesaCallbacks?: MpesaPlatformCallbackHandler;
  cardCheckout?: {
    checkout(scope: PlatformPaymentScope): Promise<PlatformCardCheckout>;
  };
}

/** A host that admits a provider replaces this; nothing here reads a key. */
export type PlatformPaymentProviderBinding = (
  stores: PlatformPaymentStores,
) => PlatformPaymentProviders;

/** Default: no provider, release mode, so every provider path refuses. */
export const UNBOUND_PLATFORM_PAYMENT_PROVIDERS: PlatformPaymentProviderBinding =
  () => ({
    runtime: { mode: 'release', now: () => new Date() },
    providers: [],
  });
