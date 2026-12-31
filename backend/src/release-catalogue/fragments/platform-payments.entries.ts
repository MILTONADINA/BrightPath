/**
 * Release-catalogue entries of the platform payment routes (feature 93
 * R-1..R-8). All are DISABLED: a catalogue entry is identity and grants
 * nothing. The release-catalogue build check evaluates
 * release-catalogue.entries.ts as text and refuses a runtime import, so that
 * file carries a literal copy of the block below; the spec beside this file
 * holds the two equal. BP-PLATFORM-PAYMENT-COLLECT-001 is pending registration
 * and on no release list.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

const BACKEND_ARTIFACT_MEMBER = 'backend';
const DENIAL_SIGNAL = 'operation_gate_denied_total';

// ---------------------------------------------------------------- copied block
/** Platform payments (a school pays the platform). Listing is not admission. */
export const PLATFORM_PAYMENT_REQUIREMENT = 'BP-PLATFORM-PAYMENT-COLLECT-001';

interface PlatformPaymentOperationSpec {
  readonly id: string;
  readonly binding: string;
  readonly effect: 'NONE' | 'ZERO_OR_ONE';
  readonly purpose: string;
  readonly resourceScope: string;
  readonly dutySeparation: string;
  readonly projection: string;
  readonly recovery: string;
  readonly kind: 'school' | 'callback' | 'operator';
}

function platformPaymentOperation(
  spec: PlatformPaymentOperationSpec,
): CatalogueEntry {
  const callback = spec.kind === 'callback';
  const operator = spec.kind === 'operator';
  const gates = callback
    ? [
        'provider-signature',
        'tenant-correlation',
        'provider-admission',
        'intent-idempotency',
        'manifest-admission',
      ]
    : operator
      ? [
          'bff-session-csrf',
          'live-platform-grant',
          'aal2',
          'manifest-admission',
        ]
      : [
          'supabase-session',
          'release-capability',
          'tenant-school-predicate',
          'provider-admission',
          'manifest-admission',
        ];
  return {
    catalogue_operation_id: spec.id,
    operation_class: callback ? 'PROVIDER_CALLBACK' : 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: spec.binding,
    client_versions: [],
    requirement_id: PLATFORM_PAYMENT_REQUIREMENT,
    acceptance_ids: ['BP-PLATFORM-PAYMENT-COLLECT-AC-001'],
    scope_kind: operator ? 'PUBLICATION' : 'TENANT_SCHOOL_RESOURCE',
    authentication_class: callback
      ? 'PROVIDER_CALLBACK'
      : operator
        ? 'CONTROL_PLANE'
        : 'USER',
    dependencies: [],
    data_class: 'TENANT_FINANCIAL_RECORD',
    effect_class: spec.effect,
    idempotency: spec.effect === 'NONE' ? 'NONE' : 'INTENT_ID',
    gates,
    audit_policy: callback
      ? 'callback-audited-no-payload'
      : 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: spec.recovery,
    purpose: spec.purpose,
    resource_scope: spec.resourceScope,
    duty_separation: spec.dutySeparation,
    projection: spec.projection,
    effect_time_revalidation: ['PROVIDER_GATE', 'ENTITLEMENT', 'PROFILE'],
    ...(callback
      ? {
          boot_route_kind: 'CALLBACK' as const,
          boot_rule: 'PROVIDER_AUTHENTICATED' as const,
        }
      : {}),
    semantic_digest: `sem.v1:${spec.id}`,
  };
}

export const PLATFORM_PAYMENT_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  platformPaymentOperation({
    id: 'platform.payment.school_start',
    binding: 'POST /api/v1/platform-payments/:paymentId/start',
    effect: 'ZERO_OR_ONE',
    kind: 'school',
    purpose: "send one school's platform payment to the provider",
    resourceScope:
      'one server-held quote of the session tenant, inside the schools of the paying role',
    dutySeparation: 'the payer names no school, amount, currency or provider',
    projection: 'payment id, status, provider, currency and minor amount',
    recovery:
      'one quote reaches the provider at most once; an unknown send stays claimed until reconciled',
  }),
  platformPaymentOperation({
    id: 'platform.payment.school_status',
    binding: 'GET /api/v1/platform-payments/:paymentId',
    effect: 'ZERO_OR_ONE',
    kind: 'school',
    purpose: 'show one school its platform payment and settle it once paid',
    resourceScope:
      'one server-held quote of the session tenant, inside the schools of the paying role',
    dutySeparation: 'the reader changes no provider evidence',
    projection: 'status, currency, minor amount and settlement state',
    recovery:
      'settlement of a paid payment is exactly once; a failed one is retried by the next read',
  }),
  platformPaymentOperation({
    id: 'platform.payment.card_checkout',
    binding: 'GET /api/v1/platform-payments/:paymentId/card-checkout',
    effect: 'NONE',
    kind: 'school',
    purpose: 'give the payer the transient card secret of its pending payment',
    resourceScope:
      'one pending card payment of the session tenant and paying school',
    dutySeparation: 'read-only; the secret is never stored',
    projection: 'payment intent id, client secret and publishable key',
    recovery: 'repeat the read; no effect to replay',
  }),
  platformPaymentOperation({
    id: 'platform.payment.mpesa_callback',
    binding: 'POST /api/v1/platform-payments/callbacks/mpesa',
    effect: 'ZERO_OR_ONE',
    kind: 'callback',
    purpose: 'accept one authenticated M-Pesa callback as a hint to query',
    resourceScope: 'the payment the stored dispatch correlation names',
    dutySeparation: 'an unsigned callback never verifies money by itself',
    projection: 'a generic acknowledgement',
    recovery:
      'a replay changes no payment; a retryable failure answers 503 for redelivery',
  }),
  platformPaymentOperation({
    id: 'platform.payment.stripe_callback',
    binding: 'POST /api/v1/platform-payments/callbacks/stripe',
    effect: 'ZERO_OR_ONE',
    kind: 'callback',
    purpose:
      'accept one signed Stripe callback for a stored provider reference',
    resourceScope: 'the payment the stored provider reference names',
    dutySeparation:
      'the current provider state is queried, never the body alone',
    projection: 'a generic acknowledgement',
    recovery:
      'a replay changes no payment; a retryable failure answers 503 for redelivery',
  }),
  platformPaymentOperation({
    id: 'platform.payment.review_list',
    binding: 'GET /api/v1/platform/payments/review',
    effect: 'NONE',
    kind: 'operator',
    purpose: 'show the platform operator the attempted payments not finished',
    resourceScope:
      'every tenant, control plane, behind a live platform grant, at most 100 rows',
    dutySeparation: 'read-only; resolving a held payment is another operation',
    projection: 'payment, tenant and school ids, amount, status and hold flags',
    recovery: 'repeat the bounded read',
  }),
];
// ------------------------------------------------------------ end copied block
