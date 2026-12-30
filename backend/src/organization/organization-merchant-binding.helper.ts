import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import {
  authorityError,
  logAuthorityDenial,
} from '../common/capabilities/institution-model-authority.capabilities';

/**
 * FR-013 / FR-014 merchant binding primitives.
 *
 * A binding ties one merchant owner/account/environment to one exact leaf and
 * one admitted provider operation. Its digest covers the binding id plus every
 * identity field, so an approver approves exactly what they reviewed and any
 * substituted account, environment, leaf or operation fails the comparison.
 * No provider or banking ownership fact is assumed here; owner verification
 * is an attested evidence reference recorded by the independent approver.
 */

export const MERCHANT_BINDING_SELECT = {
  id: true,
  organization_id: true,
  provider_operation_id: true,
  environment: true,
  merchant_owner_ref: true,
  merchant_account_ref: true,
  state: true,
  binding_digest: true,
  proposed_by: true,
  approved_by: true,
  effective_from: true,
  effective_to: true,
  revoked_at: true,
  intent_id: true,
  approval_intent_id: true,
  revocation_intent_id: true,
  created_at: true,
} as const;

export type MerchantBindingRow = Prisma.merchant_bindingsGetPayload<{
  select: typeof MERCHANT_BINDING_SELECT;
}>;

export interface MerchantIdentity {
  binding_id: string;
  organization_id: string;
  provider_operation_id: string;
  environment: string;
  merchant_owner_ref: string;
  merchant_account_ref: string;
  binding_digest: string;
}

export function merchantBindingDigest(
  identity: Omit<MerchantIdentity, 'binding_digest'>,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        identity.binding_id,
        identity.organization_id,
        identity.provider_operation_id,
        identity.environment,
        identity.merchant_owner_ref,
        identity.merchant_account_ref,
      ]),
    )
    .digest('hex');
}

export function identityOf(row: MerchantBindingRow): MerchantIdentity {
  return {
    binding_id: row.id,
    organization_id: row.organization_id,
    provider_operation_id: row.provider_operation_id,
    environment: row.environment,
    merchant_owner_ref: row.merchant_owner_ref,
    merchant_account_ref: row.merchant_account_ref,
    binding_digest: row.binding_digest,
  };
}

/** True when the stored identity still hashes to the digest it was proposed with. */
export function bindingIntact(row: MerchantBindingRow): boolean {
  const { binding_digest, ...rest } = identityOf(row);
  return merchantBindingDigest(rest) === binding_digest;
}

/** Restricted financial reference: only the last four characters are shown. */
export function maskRef(ref: string): string {
  return ref.length <= 4 ? '****' : `****${ref.slice(-4)}`;
}

/** Public projection: masked references, no idempotency bookkeeping. */
export function projectBinding(row: MerchantBindingRow) {
  const { intent_id, approval_intent_id, revocation_intent_id, ...rest } = row;
  void intent_id;
  void approval_intent_id;
  void revocation_intent_id;
  return {
    ...rest,
    merchant_owner_ref: maskRef(row.merchant_owner_ref),
    merchant_account_ref: maskRef(row.merchant_account_ref),
  };
}

export interface PaymentInitiationRequest {
  tenantId: string;
  organizationId: string;
  bindingId: string;
  providerOperationId: string;
  environment: string;
  merchantAccountRef: string;
}

type InitiationDb = Pick<
  Prisma.TransactionClient,
  'organizations' | 'merchant_bindings'
>;

/**
 * FR-014 payment-initiation check, for the payment feature to call before any
 * provider effect. Denies a group label (non-leaf organization), another
 * leaf or account, a mismatched environment or operation, a binding that is
 * not active or outside its window, and a binding whose identity no longer
 * matches its reviewed digest. Returns the exact identity the new effect must
 * store; a staff assignment or network label never reaches this decision.
 */
export async function assertPaymentInitiationBinding(
  db: InitiationDb,
  request: PaymentInitiationRequest,
  at: Date = new Date(),
): Promise<MerchantIdentity> {
  const deny = (reason: string): never => {
    logAuthorityDenial(
      'merchant.payment-initiation',
      reason,
      request.organizationId,
    );
    throw authorityError(
      'INITIATION_DENIED',
      'Payment initiation is not bound to a verified merchant for this school',
    );
  };
  const leaf = await db.organizations.findFirst({
    where: {
      id: request.organizationId,
      tenant_id: request.tenantId,
      type: { not: 'group' },
    },
    select: { id: true },
  });
  if (!leaf) return deny('not_a_leaf');
  const row = await db.merchant_bindings.findFirst({
    where: {
      id: request.bindingId,
      tenant_id: request.tenantId,
      organization_id: request.organizationId,
    },
    select: MERCHANT_BINDING_SELECT,
  });
  if (!row) return deny('binding_not_in_leaf');
  if (row.state !== 'active' || row.revoked_at)
    return deny('binding_not_active');
  if (!row.effective_from || row.effective_from > at)
    return deny('binding_not_effective');
  if (row.effective_to && row.effective_to <= at)
    return deny('binding_expired');
  if (row.provider_operation_id !== request.providerOperationId)
    return deny('operation_mismatch');
  if (row.environment !== request.environment)
    return deny('environment_mismatch');
  if (row.merchant_account_ref !== request.merchantAccountRef)
    return deny('account_mismatch');
  if (!bindingIntact(row)) return deny('digest_mismatch');
  return identityOf(row);
}

/**
 * FR-014 reconciliation: an existing indeterminate effect keeps the merchant
 * identity it was initiated under, even after the binding is revoked or
 * superseded. It is never re-resolved against the current binding.
 */
export function reconciliationMerchantIdentity(
  stored: MerchantIdentity,
): Readonly<MerchantIdentity> {
  return Object.freeze({ ...stored });
}
