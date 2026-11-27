/**
 * Feature 55 FR-005 - shared receipt scope predicate, projection and reads for
 * the reconciliation service. Every read carries tenant_id AND the caller's
 * school scope; a non-tenant-wide caller sees only its schools' receipts.
 */
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** States an operator may still reconcile (terminal states are final). */
export const RECONCILABLE_STATES = ['RECEIVED', 'CONFLICT', 'DUPLICATE'];

export const RECEIPT_SELECT = {
  id: true,
  provider_operation: true,
  contract_version: true,
  environment: true,
  state: true,
  received_at: true,
  duplicate_count: true,
  version: true,
  retained_result: true,
  organization_id: true,
} as const;

/** Explicit school predicate; tenant-level receipts need tenant-wide scope. */
export function receiptSchoolWhere(scope: ActorOrganizationScope): {
  organization_id?: { in: string[] };
} {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

/** The receipt or its open reconciliation changed under the operator (compare-and-set lost, or the database guard refused). */
export function receiptChanged(): DomainException {
  return new DomainException(
    ErrorCode.PROVIDER_CALLBACK_RECEIPT_STALE,
    'Receipt changed; reload and retry',
  );
}

export function receiptNotFound(): DomainException {
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Receipt not found');
}

export async function readReceiptInTx(
  tx: Prisma.TransactionClient,
  tenantId: string,
  scope: ActorOrganizationScope,
  id: string,
) {
  const receipt = await tx.provider_callback_receipts.findFirst({
    where: { id, tenant_id: tenantId, ...receiptSchoolWhere(scope) },
    select: RECEIPT_SELECT,
  });
  if (!receipt) throw receiptNotFound();
  return {
    ...receipt,
    received_at: receipt.received_at.toISOString(),
    open_reconciliations: 0,
  };
}
