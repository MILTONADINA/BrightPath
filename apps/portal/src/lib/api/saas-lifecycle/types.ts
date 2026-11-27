/**
 * Feature 93 (SaaS lifecycle, release control) portal wire types.
 *
 * These mirror the backend routes named in
 * features/feature-93-workflow-account-release-recovery.md (API table) and the
 * projections in backend/src/subscriptions/lifecycle/saas-lifecycle-view.helper.ts.
 * They live here, not in a generated client, until the integrator regenerates
 * backend/openapi.json and packages/shared through the pinned scripts; at that
 * point these types are replaced by the generated projection.
 *
 * Money is always an exact decimal STRING with its ISO 4217 currency
 * (INV-MONEY-002). No amount is ever converted to a float or summed across
 * currencies in the portal.
 */

/** Catalogue operation ids the portal may show a control for (FR-002). */
export const SAAS_OPERATION = {
  /** Prototype POST /entitlements/subscription - never advertised (FR-003). */
  subscriptionCreate: 'saas.subscription.create',
  /** Prototype POST /entitlements/subscription/cancel - never advertised (FR-003). */
  subscriptionCancelLegacy: 'saas.subscription.cancel_legacy',
  cancel: 'saas.subscription.cancel',
  reactivate: 'saas.subscription.reactivate',
} as const;

export type SaasOperationId = (typeof SAAS_OPERATION)[keyof typeof SAAS_OPERATION];

/** Aggregate states from the spec's Key Entities (plus legacy/trial labels). */
export type SubscriptionStatus =
  | 'active'
  | 'trial'
  | 'trialing'
  | 'payment_pending'
  | 'past_due'
  | 'suspended'
  | 'cancel_scheduled'
  | 'cancelled'
  | 'expired'
  | 'reactivation_pending'
  | (string & { readonly __unknownStatus?: never });

export type CollectionIntentStatus = 'pending' | 'settled' | 'failed' | 'indeterminate';

export type ReactivationBlocker =
  | 'PROFILE_STALE'
  | 'INDETERMINATE_EFFECT'
  | 'EVIDENCE_EXPIRED'
  | 'QUOTA_EXCEEDED'
  | 'ARTIFACT_INCOMPATIBLE';

export interface SubscriptionTermView {
  id: string;
  term_no: number;
  starts_at: string;
  ends_at: string;
  plan_version_id: string;
  price_version_id: string;
  currency: string;
  /** Exact decimal string, e.g. "1500.000000". */
  amount: string;
  status: string;
  source?: string;
}

export interface StandingNotice {
  code: string;
  message: string;
  effective_at: string | null;
  /** FR-010: operations a restricted tenant keeps (minimum-rights notice only). */
  retained_operations?: string[];
}

export interface StandingPayment {
  status: CollectionIntentStatus;
  indeterminate?: boolean;
  /** When the server will next try to confirm an indeterminate payment. */
  next_check_at: string | null;
}

export interface CurrencyConsequence {
  currency: string;
  settled: string;
  outstanding: string;
  refunded: string;
  forgiven: string;
}

export interface BillingConsequences {
  currencies: CurrencyConsequence[];
  refund_row?: string;
}

export interface StandingCancellation {
  id: string;
  effective_at: string;
  billing_consequences: BillingConsequences | null;
}

export interface SubscriptionStanding {
  id: string;
  status: SubscriptionStatus;
  /** Compare-and-set version; sent back as base_version on every mutation. */
  version: number;
  /** IANA timezone of the school profile; dates render in it with offset. */
  timezone: string;
  current_period_start?: string | null;
  current_period_end?: string | null;
  current_term: SubscriptionTermView | null;
  policy_version: string | null;
  notices: StandingNotice[];
  payment: StandingPayment | null;
  cancellation: StandingCancellation | null;
  /**
   * Exact catalogue operation ids the active release profile admits for this
   * caller. A control renders only when its id is listed; absent means absent.
   */
  admitted_operations: string[];
}

export interface SubscriptionStandingResponse {
  subscription: SubscriptionStanding | null;
}

export interface CancellationRequest {
  base_version: number;
  /** ISO 8601 instant with an explicit offset. */
  effective_at: string;
  reason: string;
}

export interface CancellationRecord {
  id: string;
  subscription_id: string;
  intent_id: string;
  effective_at: string;
  reason: string;
  billing_consequences: BillingConsequences | null;
  tenant_retained: boolean;
  replayed: boolean;
}

/** Keyset page envelope used by every feature 93 list (at most 100 rows). */
export interface LifecyclePage<T> {
  data: T[];
  next_cursor: number | string | null;
  admitted_operations?: string[];
}

export interface RenewalDueRow {
  subscription_id: string;
  tenant_id: string;
  tenant_name: string | null;
  status: SubscriptionStatus;
  version: number;
  timezone: string | null;
  current_term_no: number | null;
  current_period_end: string | null;
  next_term_no: number;
}

export interface CollectionIntentRow {
  id: string;
  subscription_id: string;
  tenant_id: string;
  tenant_name: string | null;
  term_id: string;
  term_no: number | null;
  amount: string;
  currency: string;
  method: 'manual' | 'provider';
  status: CollectionIntentStatus;
  indeterminate: boolean;
  disputed?: boolean;
  /** Provider/manual effect id; a duplicate callback converges on it (FR-012). */
  effect_id?: string;
  next_check_at: string | null;
  created_at: string | null;
}

export interface ReactivationEligibility {
  subscription_id: string;
  status: SubscriptionStatus;
  version: number;
  /** False when the current state cannot be reactivated at all. */
  state_reactivatable?: boolean;
  eligible: boolean;
  blockers: ReactivationBlocker[];
  evaluated_at: string | null;
}

export interface ReactivationRequest {
  base_version: number;
  new_terms_ref: string;
  starts_at: string;
  ends_at: string;
  plan_version_id: string;
  price_version_id: string;
  currency: string;
  amount: string;
}

export interface ReactivationResult {
  subscription_id: string;
  status: string;
  term: SubscriptionTermView;
  replayed: boolean;
}

export interface ReleaseOperationRow {
  catalogue_operation_id: string;
  group: 'SAAS' | 'ACCOUNT_IDENTITY' | 'RELEASE_CONTROL' | string;
  requirement_id: string;
  acceptance_id: string;
  method: string;
  path: string | null;
  enabled: boolean;
  refusals: string[];
}

export interface ReleaseOperationsPage extends LifecyclePage<ReleaseOperationRow> {
  profile_id: string;
}

export interface PageRequest {
  limit?: number;
  after?: number | string | null;
}
