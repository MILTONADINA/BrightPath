import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { APP_ROLES } from '../auth/app-roles';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { setLockedInvoiceStatusFromCurrentPaid } from './credit-invoice';
import { assertNoOverCredit } from './credit-overcredit-guard';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import {
  LockedInvoiceRelations,
  lockAndAssertInvoiceRelations,
} from './finance-exact-relation-guard.helper';

/**
 * Money-write guards for the finance module, extracted from
 * ReconciliationCreditService / FinancePlatformWritesService to keep both
 * under the 200-line service cap.
 */

/**
 * Land an applied credit-note amount on the invoice — the invoice half of
 * applyCreditNote. Atomic, tenant-scoped increment (no lost update) with the
 * terminal-status filter in the WHERE (race-safe with a concurrent
 * cancel/void/refund), THEN the status is derived from the post-increment paid
 * total (R10-09 sibling) with the over-credit backstop.
 *
 * A 0-row landing is a HARD FAILURE, never a skip: by this point the
 * surrounding transaction has already decremented the credit note and written
 * the application row, so committing with an uncredited invoice consumes the
 * note while the invoice never receives the money — the credit silently
 * evaporates. Throwing rolls the WHOLE tx back (note balance, application row
 * and invoice all stay consistent) and surfaces the concurrent write-off.
 */
export async function creditInvoiceOrFail(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
  amt: Prisma.Decimal.Value,
  actorScope?: ActorOrganizationScope,
): Promise<void> {
  const locked = await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Credit-note invoice',
    actorScope,
  });
  return creditLockedInvoiceOrFail(tx, locked, amt);
}

/**
 * Apply the scalar half of an already-staged credit-note constituent.  The
 * branded capability can only be obtained from the same-transaction exact
 * relation guard, preventing a caller from bypassing the required preflight
 * merely to avoid observing its deliberate intermediate state.
 */
export async function creditLockedInvoiceOrFail(
  tx: Prisma.TransactionClient,
  locked: LockedInvoiceRelations,
  amt: Prisma.Decimal.Value,
): Promise<void> {
  if (locked.tx !== tx) {
    throw new ConflictException(
      'Credit-note invoice lock does not belong to this transaction',
    );
  }
  const { tenantId, invoiceId, actorScope } = locked;
  const scopeWhere: Prisma.invoicesWhereInput = {
    deleted_at: null,
    ...invoiceOrganizationWhere(actorScope, tenantId),
  };
  const credited = await tx.invoices.updateMany({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      status: { in: OUTSTANDING_INVOICE_STATUSES },
      ...scopeWhere,
    },
    data: {
      amount_paid: { increment: amt },
      updated_at: new Date(),
    },
  });
  if (credited.count === 0) {
    throw new ConflictException(
      `Invoice ${invoiceId} became unpayable or was removed while the credit note was being applied; the credit note was not consumed`,
    );
  }
  // Cap: the increment has no balance cap; fail closed if paid > total.
  await assertNoOverCredit(tx, tenantId, invoiceId, scopeWhere);
  await setLockedInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId, {
    scopeWhere,
    requireMatch: true,
  });
  await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Credit-note invoice post-state',
    actorScope,
  });
}

/**
 * Deny unless the caller holds the platform_admin role (legacy `super_admin`
 * normalizes to it — see app-roles LEGACY aliases). Used by money writes whose
 * route @Roles list is shared with tenant-side roles but whose semantics are
 * platform-side only, e.g. settling a platform-subscription invoice: the
 * BILLED tenant's own ADMIN/FINANCE must never be able to record a fabricated
 * payment against the invoice the platform issued to them.
 */
export async function assertPlatformAdminCaller(
  prisma: PrismaService,
  userId: string,
): Promise<void> {
  // INV-TRUTH-004: push the capability predicate into the query; a capped role
  // prefix could hide the authorizing platform_admin/super_admin row.
  const grant = await prisma.user_roles.findFirst({
    where: {
      user_id: userId,
      role: {
        in: [APP_ROLES.PLATFORM_ADMIN, 'super_admin'],
        mode: 'insensitive',
      },
    },
    select: { id: true },
  });
  if (!grant) {
    throw new ForbiddenException(
      'Only platform administrators can record subscription-invoice payments',
    );
  }
}
