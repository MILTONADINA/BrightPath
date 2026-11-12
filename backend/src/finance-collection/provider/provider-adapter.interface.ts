import type { ProviderOperationAdmission } from './provider-admission.register';

/**
 * Provider adapter contract (FR-011, FR-023). BrightPath code never holds a
 * provider credential: an adapter owns its custody and exposes only
 * verification and initiation. No live adapter exists; only the sandbox
 * adapter is implemented, and none is registered by default.
 */

/**
 * Callback authentication schemes. Only a signature computed over the exact
 * raw request bytes is sufficient. A static shared-secret token, basic auth
 * or an IP allowlist authenticates nothing about the bytes and is refused.
 */
export const SUFFICIENT_CALLBACK_SCHEMES = [
  'hmac_sha256_raw_body',
  'asymmetric_raw_body',
] as const;
export const INSUFFICIENT_CALLBACK_SCHEMES = [
  'shared_secret_token',
  'basic_auth',
  'ip_allowlist',
] as const;
export type ProviderCallbackScheme =
  | (typeof SUFFICIENT_CALLBACK_SCHEMES)[number]
  | (typeof INSUFFICIENT_CALLBACK_SCHEMES)[number];

export function isSufficientCallbackScheme(
  scheme: ProviderCallbackScheme,
): boolean {
  return (SUFFICIENT_CALLBACK_SCHEMES as readonly string[]).includes(scheme);
}

/** Provider-reported outcome classes. Only `succeeded` can settle. */
export type ProviderEventStatus = 'succeeded' | 'failed' | 'pending';

/** A callback whose signature over the raw bytes verified. */
export interface VerifiedProviderEvent {
  readonly provider_event_id: string;
  /** Account the provider says the event belongs to. */
  readonly account_ref: string;
  /** BrightPath `effect_id` the provider echoes as merchant reference. */
  readonly merchant_reference: string | null;
  readonly provider_reference: string | null;
  readonly status: ProviderEventStatus;
  /** Exact decimal string as reported; never parsed as a float. */
  readonly amount: string | null;
  readonly currency: string | null;
}

export type ProviderCallbackVerification =
  | { readonly verified: true; readonly event: VerifiedProviderEvent }
  | {
      readonly verified: false;
      readonly reason_class:
        | 'signature_invalid'
        | 'timestamp_out_of_window'
        | 'malformed';
    };

/** The server-derived request an adapter may send. Nothing is client-set. */
export interface ProviderInitiationRequest {
  readonly admission: ProviderOperationAdmission;
  readonly effect_id: string;
  readonly amount: string;
  readonly currency: string;
}

/**
 * Initiation outcome. `accepted` is never settlement. `rejected_no_effect`
 * is only for a provider answer that proves no charge can occur. A thrown
 * error or timeout is an unknown outcome and stays indeterminate.
 */
export type ProviderInitiationOutcome =
  | { readonly kind: 'accepted'; readonly provider_reference: string }
  | { readonly kind: 'rejected_no_effect' };

export interface ProviderAdapter {
  readonly adapter_id: string;
  readonly mode: 'sandbox' | 'live';
  readonly callback_scheme: ProviderCallbackScheme;
  /** Verify a signature over the exact raw bytes; never over parsed JSON. */
  verifyCallback(
    rawBody: Buffer,
    headers: Readonly<Record<string, string | string[] | undefined>>,
    admission: ProviderOperationAdmission,
  ): ProviderCallbackVerification;
  initiate(request: ProviderInitiationRequest): Promise<ProviderInitiationOutcome>;
}
