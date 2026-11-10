/**
 * Feature 55 FR-001 / FR-003 - closed provider-callback operation catalogue.
 *
 * Every admitted provider callback operation has its OWN catalogue identity
 * and a versioned contract: canonical signed bytes, algorithm, key rotation,
 * replay window, payload bounds, server-derived tenant/account/environment
 * routing, idempotency key, reconciliation and acknowledgement. Payment and
 * communication callbacks keep separate identities and separate evidence.
 *
 * Nothing here is enabled: release 1 admits no provider callback
 * (OWNER-PROVIDER-001 Option A; BP-PAYMENT-CALLBACK-001 and
 * BP-COMMS-PROVIDER-CHANNEL-001 are in FIRST_SCHOOL_PORTAL_V1 list C). A
 * contract becomes admissible only when BOTH this reviewed code sets
 * `enabled: true` AND the migration-controlled `provider_operation_contracts`
 * row is enabled AND the signed release profile admits the operation.
 *
 * Signing schemes:
 * - `svix-v1` is the scheme Resend delivery-status webhooks use (O-55-1):
 *   signed content `${svix-id}.${svix-timestamp}.${raw body}`, HMAC-SHA256,
 *   header `svix-signature` = space-separated `v1,<base64>` entries.
 * - `bp-fixture-hmac-sha256-v1` is a BrightPath SYNTHETIC payment fixture. It
 *   is not any real provider's scheme and is never wired to a live provider;
 *   real payment providers are rebuilt under this contract by their own
 *   feature only when a profile admits them (O-55-6).
 */

export type ProviderCallbackClass = 'payment' | 'communication';
export type ProviderCallbackScheme = 'svix-v1' | 'bp-fixture-hmac-sha256-v1';
export type ProviderEnvironment = 'sandbox' | 'production';

export interface ProviderCallbackAcknowledgement {
  /** HTTP status the provider expects for an accepted (or duplicate) event. */
  readonly status: 200 | 202 | 204;
}

export interface ProviderOperationContract {
  readonly providerOperation: string;
  readonly contractVersion: number;
  readonly callbackClass: ProviderCallbackClass;
  readonly scheme: ProviderCallbackScheme;
  readonly algorithm: 'hmac-sha256';
  /** Ordered tokens joined with '.' to build the signed bytes. */
  readonly canonicalBytes: readonly string[];
  readonly headers: {
    readonly eventId: string;
    readonly timestamp: string;
    readonly signature: string;
    readonly keyId?: string;
    readonly accountRef?: string;
    readonly environment?: string;
  };
  /** Overlapping keys accepted during rotation (current + previous). */
  readonly maxActiveKeys: number;
  readonly replayWindowSeconds: number;
  readonly payloadMaxBytes: number;
  /** Routing keys resolved ONLY from the server-held account mapping. */
  readonly routingKeys: readonly ['provider_account_ref', 'environment'];
  readonly idempotencyKey: 'provider_event_id';
  /**
   * True when a provider redelivery re-signs with a fresh timestamp, so a
   * byte-identical replay of an earlier delivery is a replay, not a retry.
   */
  readonly redeliveryResigns: boolean;
  /** Top-level payload fields copied into the retained result (no PII). */
  readonly retainedResultFields: readonly string[];
  readonly acknowledgement: ProviderCallbackAcknowledgement;
  /** Late/duplicate/conflicting callbacks route to reconciliation. */
  readonly reconciliation: 'record-and-reconcile';
  readonly enabled: boolean;
}

/** Signed-byte tokens: `header:<name>` or `body` (raw request bytes). */
export const PROVIDER_CALLBACK_CATALOGUE: readonly ProviderOperationContract[] =
  Object.freeze([
    Object.freeze({
      providerOperation: 'resend.email.delivery-status',
      contractVersion: 1,
      callbackClass: 'communication',
      scheme: 'svix-v1',
      algorithm: 'hmac-sha256',
      canonicalBytes: ['header:svix-id', 'header:svix-timestamp', 'body'],
      headers: {
        eventId: 'svix-id',
        timestamp: 'svix-timestamp',
        signature: 'svix-signature',
      },
      maxActiveKeys: 2,
      replayWindowSeconds: 300,
      payloadMaxBytes: 65_536,
      routingKeys: ['provider_account_ref', 'environment'],
      idempotencyKey: 'provider_event_id',
      redeliveryResigns: true,
      retainedResultFields: ['type', 'created_at'],
      acknowledgement: { status: 200 },
      reconciliation: 'record-and-reconcile',
      enabled: false,
    } as const),
    Object.freeze({
      providerOperation: 'fixture.payment.settlement',
      contractVersion: 1,
      callbackClass: 'payment',
      scheme: 'bp-fixture-hmac-sha256-v1',
      algorithm: 'hmac-sha256',
      canonicalBytes: [
        'header:x-bp-timestamp',
        'header:x-bp-event-id',
        'header:x-bp-account',
        'header:x-bp-environment',
        'body',
      ],
      headers: {
        eventId: 'x-bp-event-id',
        timestamp: 'x-bp-timestamp',
        signature: 'x-bp-signature',
        keyId: 'x-bp-key-id',
        accountRef: 'x-bp-account',
        environment: 'x-bp-environment',
      },
      maxActiveKeys: 2,
      replayWindowSeconds: 300,
      payloadMaxBytes: 16_384,
      routingKeys: ['provider_account_ref', 'environment'],
      idempotencyKey: 'provider_event_id',
      redeliveryResigns: true,
      retainedResultFields: ['status', 'reference'],
      acknowledgement: { status: 200 },
      reconciliation: 'record-and-reconcile',
      enabled: false,
    } as const),
  ]);

/** Injection token so tests can supply enabled fixture contracts. */
export const PROVIDER_CALLBACK_CATALOGUE_TOKEN = Symbol(
  'PROVIDER_CALLBACK_CATALOGUE',
);

export const PROVIDER_OPERATION_PATTERN = /^[a-z0-9]+(?:[.-][a-z0-9]+){1,7}$/;

export function findProviderOperationContract(
  catalogue: readonly ProviderOperationContract[],
  providerOperation: string,
): ProviderOperationContract | undefined {
  if (!PROVIDER_OPERATION_PATTERN.test(providerOperation)) return undefined;
  return catalogue.find((c) => c.providerOperation === providerOperation);
}

export interface CallbackAdmissionInput {
  contract: ProviderOperationContract | undefined;
  /** `provider_operation_contracts.enabled` for this exact contract version. */
  contractRowEnabled: boolean;
  /** Whether the signed release profile admits this exact operation. */
  profileAdmits: boolean;
  /**
   * Route metadata such as `@Public()`. Accepted only so the verdict can prove
   * it is IGNORED: public-route metadata never acts as release authority.
   */
  routeMarkedPublic?: boolean;
}

export type CallbackAdmission = 'admitted' | 'disabled';

/** FR-003: admission depends on the contract, never on public metadata. */
export function resolveCallbackAdmission(
  input: CallbackAdmissionInput,
): CallbackAdmission {
  const { contract } = input;
  if (!contract || !contract.enabled) return 'disabled';
  if (!input.contractRowEnabled || !input.profileAdmits) return 'disabled';
  return 'admitted';
}

/**
 * FR-001 contract completeness: every field the spec requires is declared.
 * Returns the missing field names (empty = complete).
 */
export function providerContractGaps(
  contract: ProviderOperationContract,
): string[] {
  const gaps: string[] = [];
  if (!PROVIDER_OPERATION_PATTERN.test(contract.providerOperation))
    gaps.push('provider_operation');
  if (
    !Number.isInteger(contract.contractVersion) ||
    contract.contractVersion < 1
  )
    gaps.push('contract_version');
  if (!contract.canonicalBytes.includes('body')) gaps.push('canonical_bytes');
  if (contract.maxActiveKeys < 1) gaps.push('key_rotation');
  if (contract.replayWindowSeconds <= 0) gaps.push('replay_window');
  if (contract.payloadMaxBytes <= 0) gaps.push('payload_bounds');
  if (contract.routingKeys.length !== 2) gaps.push('routing');
  if (contract.idempotencyKey !== 'provider_event_id') gaps.push('idempotency');
  if (!contract.acknowledgement?.status) gaps.push('acknowledgement');
  if (contract.reconciliation !== 'record-and-reconcile')
    gaps.push('reconciliation');
  return gaps;
}

/**
 * R-1 / O-55-6: the six legacy provider entry points that sit OUTSIDE this
 * contract. A route scan must enumerate them; none may be deployed or
 * admitted until rebuilt under FR-001..FR-005.
 */
export const LEGACY_PROVIDER_CALLBACK_ENTRY_POINTS = Object.freeze([
  'supabase/functions/mpesa-webhook',
  'supabase/functions/mtn-webhook',
  'supabase/functions/airtel-webhook',
  'supabase/functions/stripe-webhook',
  'supabase/functions/whatsapp-webhook',
  'POST /internal/mobile-money/settle',
] as const);
