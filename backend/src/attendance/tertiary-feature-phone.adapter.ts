/**
 * FR-009 provider boundary for SMS/USSD attendance check-in (feature 86).
 *
 * A provider adapter authenticates the webhook (signature, account), binds the
 * message to a tenant, school leaf and provider account, and reports identity,
 * SIM-swap, disclosure and cost authority. NO adapter is registered in this
 * release: provider, account, secret source and cost decisions are open, so
 * every provider webhook answers the disabled-operation response. Sandbox
 * adapters may be registered only in tests; no live key is read anywhere.
 */
export interface FeaturePhoneWebhookInput {
  provider: string;
  headers: Record<string, string | string[] | undefined>;
  body: {
    channel: 'SMS' | 'USSD';
    replay_key: string;
    msisdn_token: string;
    code: string;
    session_ref?: string;
  };
}

export interface FeaturePhoneProviderVerdict {
  authenticated: boolean;
  tenantId: string | null;
  organizationId: string | null;
  providerAccountRef: string | null;
  accountBound: boolean;
  costAuthorityCurrent: boolean;
  identityBindingRef: string | null;
  simSwapDetected: boolean;
  disclosureCurrent: boolean;
}

export interface FeaturePhoneProviderAdapter {
  readonly provider: string;
  /** Verify the exact capped wire bytes before parsing or semantic validation. */
  authenticate(input: {
    provider: string;
    headers: Record<string, string | string[] | undefined>;
    rawBody: Buffer;
  }): Promise<boolean>;
  verify(input: FeaturePhoneWebhookInput): Promise<FeaturePhoneProviderVerdict>;
}

/** Nest injection token for the registered adapters (empty by default). */
export const FEATURE_PHONE_PROVIDER_ADAPTERS = Symbol(
  'FEATURE_PHONE_PROVIDER_ADAPTERS',
);
