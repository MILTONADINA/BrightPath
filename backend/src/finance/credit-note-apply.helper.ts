import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { APP_ROLES } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { setInvoiceStatusFromCurrentPaid } from './credit-invoice';
import { assertNoOverCredit } from './credit-overcredit-guard';
import { TERMINAL_CREDIT_STATUSES } from './invoice-status';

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
): Promise<void> {
  const credited = await tx.invoices.updateMany({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      status: { notIn: TERMINAL_CREDIT_STATUSES },
    },
    data: {
      amount_paid: { increment: amt },
      updated_at: new Date(),
    },
  });
  if (credited.count === 0) {
    throw new ConflictException(
      `Invoice ${invoiceId} was cancelled or removed while the credit note was being applied; the credit note was not consumed`,
    );
  }
  // Cap: the increment has no balance cap; fail closed if paid > total.
  await assertNoOverCredit(tx, tenantId, invoiceId);
  await setInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId);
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
