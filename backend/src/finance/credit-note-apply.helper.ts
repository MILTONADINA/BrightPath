import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { APP_ROLES } from '../auth/app-roles';
import { holdsLivePlatformOperator } from '../auth/platform-operator-authority.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { appendCreditNoteCredit } from '../finance-collection/ledger/ledger-credit-note.helper';
import { assertNoOverCredit } from './credit-overcredit-guard';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import {
  LockedInvoiceRelations,
  lockAndAssertInvoiceRelations,
} from './finance-exact-relation-guard.helper';
import { financeForbidden } from './finance-refusal';

/**
 * Money-write guards for the finance module, extracted from
 * ReconciliationCreditService / FinancePlatformWritesService to keep both
 * under the 200-line service cap.
 */

/** Provenance of one credit-note redemption (FR-018). */
export interface CreditNoteCreditFact {
  creditNoteId: string;
  applicationId: string;
  currency: string;
  actorId: string | undefined;
}

/**
 * Land an applied credit-note amount on the obligation — the invoice half of
 * applyCreditNote. FR-018: a credit is a distinct ledger_adjustments fact
 * (kind=credit, origin=credit_note); it NEVER increments invoices.amount_paid
 * or edits the invoice status, so a credit cannot impersonate payment. The
 * obligation must still be outstanding and in scope, and the credit must fit
 * the one headroom shared with allocation and waiver (over-credit backstop).
 *
 * A refusal is a HARD FAILURE, never a skip: by this point the surrounding
 * transaction has already decremented the credit note and written the
 * application row, so throwing rolls the WHOLE tx back (note balance,
 * application row and credit fact stay consistent).
 */
export async function creditInvoiceOrFail(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
  amt: Prisma.Decimal.Value,
  fact: CreditNoteCreditFact,
  actorScope?: ActorOrganizationScope,
): Promise<void> {
  const locked = await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Credit-note invoice',
    actorScope,
  });
  return creditLockedInvoiceOrFail(tx, locked, amt, fact);
}

/**
 * Record the ledger half of an already-staged credit-note constituent.  The
 * branded capability can only be obtained from the same-transaction exact
 * relation guard, preventing a caller from bypassing the required preflight.
 */
export async function creditLockedInvoiceOrFail(
  tx: Prisma.TransactionClient,
  locked: LockedInvoiceRelations,
  amt: Prisma.Decimal.Value,
  fact: CreditNoteCreditFact,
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
  const outstanding = await tx.invoices.findFirst({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      status: { in: OUTSTANDING_INVOICE_STATUSES },
      ...scopeWhere,
    },
    select: { id: true },
  });
  if (!outstanding) {
    throw new ConflictException(
      `Invoice ${invoiceId} became unpayable or was removed while the credit note was being applied; the credit note was not consumed`,
    );
  }
  await appendCreditNoteCredit(tx, {
    tenantId,
    invoiceId,
    creditNoteId: fact.creditNoteId,
    applicationId: fact.applicationId,
    amount: new Prisma.Decimal(amt),
    currency: fact.currency,
    actorId: fact.actorId,
    actorScope,
  });
  await assertNoOverCredit(tx, tenantId, invoiceId, scopeWhere, actorScope);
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
  const label = await prisma.user_roles.findFirst({
    where: {
      user_id: userId,
      tenant_id: null,
      organization_id: null,
      role: {
        in: [APP_ROLES.PLATFORM_ADMIN, 'super_admin'],
        mode: 'insensitive',
      },
    },
    select: { id: true },
  });
  // INV-AUTHZ-350: the row is a label; the live operator grant is the authority.
  if (!label || !(await holdsLivePlatformOperator(prisma, userId))) {
    throw financeForbidden(
      'Only platform administrators can record subscription-invoice payments',
    );
  }
}
