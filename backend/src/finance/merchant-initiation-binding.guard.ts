import type { Prisma } from '@prisma/client';
import {
  authorityError,
  logAuthorityDenial,
} from '../common/capabilities/institution-model-authority.capabilities';
import {
  assertPaymentInitiationBinding,
  reconciliationMerchantIdentity,
  type MerchantIdentity,
} from '../organization/organization-merchant-binding.helper';

/**
 * FR-014 (BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001): school-fee payment
 * initiation is bound to the exact verified merchant of the school leaf.
 *
 * The resolver takes the tenant from the verified session and the school leaf
 * from the server-derived invoice context; nothing in the client body selects
 * the binding, the account, the environment or the operation. Exactly one
 * active, in-window binding must match; zero or several deny by default. The
 * returned identity is stored on the effect row (payments.metadata) so an
 * indeterminate effect reconciles under the identity it was initiated with,
 * even after the binding is revoked or superseded.
 */

export type SchoolFeeGateway = 'mpesa' | 'mtn' | 'airtel' | 'bank_transfer';

/**
 * Provider operation ids a school-fee binding must name. They are inert until
 * the release profile admits them (ADMITTED_MERCHANT_PROVIDER_OPERATIONS is
 * empty), so no binding can be configured and every initiation denies today.
 */
export const SCHOOL_FEE_PROVIDER_OPERATIONS: Readonly<
  Record<SchoolFeeGateway, string>
> = Object.freeze({
  mpesa: 'finance.school-fee.mpesa.stk-push',
  mtn: 'finance.school-fee.mtn.request-to-pay',
  airtel: 'finance.school-fee.airtel.request-to-pay',
  bank_transfer: 'finance.school-fee.bank-transfer.intent',
});

/** Gateways whose effect uses a server-configured merchant account reference. */
const CONFIGURED_ACCOUNT_FIELD: Partial<Record<SchoolFeeGateway, string>> = {
  mpesa: 'business_shortcode',
  mtn: 'merchant_account_ref',
  airtel: 'merchant_account_ref',
};

type BindingDb = Pick<
  Prisma.TransactionClient,
  'organizations' | 'merchant_bindings'
>;

export interface SchoolFeeBindingRequest {
  tenantId: string;
  /** Server-derived school leaf of the invoice; null denies. */
  organizationId: string | null;
  gateway: SchoolFeeGateway;
  /** Server-only gateway config (decrypted); null for a bank-transfer intent. */
  config: Record<string, unknown> | null;
}

function deny(reason: string, reference: string): never {
  logAuthorityDenial('merchant.payment-initiation', reason, reference);
  throw authorityError(
    'INITIATION_DENIED',
    'Payment initiation is not bound to a verified merchant for this school',
  );
}

/** Environment comes from the server-side gateway row, never the client. */
export function merchantEnvironmentOf(
  gateway: SchoolFeeGateway,
  config: Record<string, unknown> | null,
): 'sandbox' | 'production' | null {
  // A bank-transfer intent has no provider sandbox; it is a live ledger intent.
  if (gateway === 'bank_transfer') return 'production';
  const env = config?.merchant_environment;
  if (env === 'sandbox' || env === 'production') return env;
  if (config?.is_sandbox === true) return 'sandbox';
  if (config?.is_sandbox === false) return 'production';
  return null;
}

function configuredAccountRef(
  gateway: SchoolFeeGateway,
  config: Record<string, unknown> | null,
): string | null | undefined {
  const field = CONFIGURED_ACCOUNT_FIELD[gateway];
  if (!field) return undefined;
  const value = config?.[field];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/**
 * Resolve the single active, in-window binding for this school leaf, provider
 * operation and environment, then run the FR-014 initiation check on it.
 * Call immediately before any provider/adapter effect is prepared.
 */
export async function resolveSchoolFeeMerchantBinding(
  db: BindingDb,
  request: SchoolFeeBindingRequest,
  at: Date = new Date(),
): Promise<MerchantIdentity> {
  const { tenantId, organizationId, gateway, config } = request;
  if (!organizationId) return deny('no_school_leaf', tenantId);
  const environment = merchantEnvironmentOf(gateway, config);
  if (!environment) return deny('environment_unknown', organizationId);
  const accountRef = configuredAccountRef(gateway, config);
  if (accountRef === null) return deny('account_unconfigured', organizationId);
  const providerOperationId = SCHOOL_FEE_PROVIDER_OPERATIONS[gateway];
  const candidates = await db.merchant_bindings.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      provider_operation_id: providerOperationId,
      environment,
      state: 'active',
      revoked_at: null,
      effective_from: { lte: at },
      OR: [{ effective_to: null }, { effective_to: { gt: at } }],
    },
    select: { id: true, merchant_account_ref: true },
    take: 2,
  });
  if (candidates.length === 0) return deny('no_binding', organizationId);
  if (candidates.length > 1) return deny('ambiguous_binding', organizationId);
  const [only] = candidates;
  return assertPaymentInitiationBinding(
    db,
    {
      tenantId,
      organizationId,
      bindingId: only.id,
      providerOperationId,
      environment,
      merchantAccountRef: accountRef ?? only.merchant_account_ref,
    },
    at,
  );
}

/**
 * Re-check inside the effect-row transaction: a revocation or substitution
 * that raced the preflight denies before the row (and so the provider call)
 * exists, and the locked invoice leaf must equal the bound leaf.
 */
export async function recheckSchoolFeeMerchantBinding(
  db: BindingDb,
  tenantId: string,
  lockedOrganizationId: string | null,
  identity: MerchantIdentity,
  at: Date = new Date(),
): Promise<MerchantIdentity> {
  if (lockedOrganizationId !== identity.organization_id) {
    return deny('leaf_changed', identity.organization_id);
  }
  return assertPaymentInitiationBinding(
    db,
    {
      tenantId,
      organizationId: identity.organization_id,
      bindingId: identity.binding_id,
      providerOperationId: identity.provider_operation_id,
      environment: identity.environment,
      merchantAccountRef: identity.merchant_account_ref,
    },
    at,
  );
}

/** Metadata projection stored on the payment row. */
export function merchantIdentityMetadata(
  identity: MerchantIdentity,
): Prisma.InputJsonObject {
  return { merchant_identity: { ...identity } };
}

const IDENTITY_KEYS: readonly (keyof MerchantIdentity)[] = [
  'binding_id',
  'organization_id',
  'provider_operation_id',
  'environment',
  'merchant_owner_ref',
  'merchant_account_ref',
  'binding_digest',
];

/**
 * Reconciliation reads the identity the effect was initiated under; it is
 * never re-resolved against the current binding. Missing or malformed
 * metadata yields null (the caller treats that effect as unbound).
 */
export function storedMerchantIdentity(
  metadata: unknown,
): Readonly<MerchantIdentity> | null {
  if (!metadata || typeof metadata !== 'object') return null;
  const raw = (metadata as Record<string, unknown>).merchant_identity;
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  if (!IDENTITY_KEYS.every((key) => typeof record[key] === 'string'))
    return null;
  const identity = Object.fromEntries(
    IDENTITY_KEYS.map((key) => [key, record[key]]),
  ) as unknown as MerchantIdentity;
  return reconciliationMerchantIdentity(identity);
}
