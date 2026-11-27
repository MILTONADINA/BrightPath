import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { loadLedgerObligation } from '../finance-collection/ledger/ledger-headroom.helper';

/**
 * Over-credit backstop for credit-note redemption (FR-018). A credit is now a
 * distinct ledger_adjustments fact and never increments invoices.amount_paid,
 * so the post-write check is the shared ledger headroom: legacy recorded paid
 * + net settlement allocations + credits + waivers (applied or pending) must
 * not exceed the obligation total. Over-commitment throws so the whole
 * transaction (note decrement, application row and credit fact) rolls back.
 * A zero-value obligation has no headroom either.
 */
export async function assertNoOverCredit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
  scopeWhere: Prisma.invoicesWhereInput = {},
  actorScope?: ActorOrganizationScope,
): Promise<void> {
  const post = await tx.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId, ...scopeWhere },
    select: { id: true },
  });
  if (!post) {
    throw new ConflictException(
      `Invoice ${invoiceId} became inaccessible while the credit note was being applied; the credit note was not consumed`,
    );
  }
  const obligation = await loadLedgerObligation(tx, {
    tenantId,
    obligationId: invoiceId,
    scope: actorScope ?? { tenantWide: true, organizationIds: [] },
    requireOpen: false,
  });
  if (obligation.overcommitted) {
    throw new BadRequestException(
      `Credit note would over-credit the invoice (total ${obligation.total.toFixed(2)}); reduce the applied amount to the outstanding balance.`,
    );
  }
}
