import type {
  ProviderEnvironment,
  SeparatedOperation,
} from '../common/graph-provider-money-messages-identity-policy-helper';

/**
 * The only seam through which a mandate, payout, prompt or tokenization can
 * reach a provider. FR-010: real provider values and behaviour are unresolved
 * inputs, so the production binding is `NoLiveProviderAdapter`, which never
 * opens a socket. Tests bind the isolated `FixtureProvider`.
 */
export const PROVIDER_OPERATION_ADAPTER = Symbol('PROVIDER_OPERATION_ADAPTER');

export interface ProviderDispatchRequest {
  readonly operation: SeparatedOperation;
  /** Our effect id, sent as the provider idempotency/correlation key. */
  readonly effectId: string;
  readonly provider: string;
  readonly accountRef: string;
  readonly environment: ProviderEnvironment;
  readonly country: string;
  readonly amountMinor: string | null;
  readonly currency: string | null;
  /** Opaque recipient/payer reference; never a raw card or credential. */
  readonly counterpartyRef: string | null;
}

export type ProviderDispatchOutcome =
  | 'ACCEPTED'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'TIMEOUT_AFTER_SEND'
  | 'NOT_SENT'
  | 'THROTTLED';

export interface ProviderDispatchResult {
  readonly outcome: ProviderDispatchOutcome;
  readonly providerRef: string | null;
  /** What the provider says it acted on; checked against the decision. */
  readonly accountRef: string | null;
  readonly currency: string | null;
  /** TOKENIZE only: provider-hosted entry reference returned to the client. */
  readonly hostedEntryRef?: string | null;
  /** TOKENIZE only: opaque provider token (stored encrypted, never returned). */
  readonly providerToken?: string | null;
  readonly cardBrand?: string | null;
  readonly cardLast4?: string | null;
}

export interface ProviderOperationAdapter {
  dispatch(request: ProviderDispatchRequest): Promise<ProviderDispatchResult>;
  /** Reconcile an AWAITING/INDETERMINATE effect by query, never by resend. */
  query(request: ProviderDispatchRequest): Promise<ProviderDispatchResult>;
}

/** Production binding: no live provider is approved for any profile (O-19-3). */
export class NoLiveProviderAdapter implements ProviderOperationAdapter {
  dispatch(): Promise<ProviderDispatchResult> {
    return Promise.resolve(NOT_SENT);
  }
  query(): Promise<ProviderDispatchResult> {
    return Promise.resolve(NOT_SENT);
  }
}

const NOT_SENT: ProviderDispatchResult = {
  outcome: 'NOT_SENT',
  providerRef: null,
  accountRef: null,
  currency: null,
};
