import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';

const ISO_4217_SHAPE = /^[A-Z]{3}$/;

/**
 * FR-009: the legacy `POST /finance/payment-plans` currency is server-owned.
 *
 * The compiled `'USD'` column default on `payment_plans.currency` is dropped
 * (migration 18_finance_legacy_defaults), so the service must supply the
 * currency explicitly. The only server-owned source a plan has is the
 * obligation it settles: the linked invoice's recorded currency, read with
 * explicit tenant, student and school predicates (Prisma bypasses RLS).
 *
 * - no linked invoice: there is no server-owned currency to take, so the plan
 *   is refused with `FINANCE.PROVENANCE.REQUIRED` rather than guessing a
 *   tenant or compiled default (OQ-S18-LEGACY-004);
 * - invoice currency missing or not an ISO 4217 shape: same refusal; it is
 *   never replaced by a fallback such as 'KES' or 'USD';
 * - a client-supplied `currency` is only an assertion: a different value is
 *   refused with `FINANCE.CURRENCY.MISMATCH`; it never sets the stored value.
 */
export async function resolveServerPlanCurrency(
  prisma: Pick<PrismaService, 'invoices'>,
  args: {
    tenantId: string;
    studentId: string;
    invoiceId?: string;
    clientCurrency?: string;
    actorScope?: ActorOrganizationScope;
  },
): Promise<string> {
  if (!args.invoiceId) {
    throw new DomainException(
      ErrorCode.FINANCE_PROVENANCE_REQUIRED,
      'A payment plan must settle an invoice whose currency is recorded',
    );
  }
  const invoice = await prisma.invoices.findFirst({
    where: {
      id: args.invoiceId,
      tenant_id: args.tenantId,
      student_id: args.studentId,
      deleted_at: null,
      ...invoiceOrganizationWhere(args.actorScope, args.tenantId),
    },
    select: { currency: true },
  });
  if (!invoice) {
    throw new NotFoundException(
      `Invoice ${args.invoiceId} not found for this student`,
    );
  }
  const recorded = invoice.currency?.trim().toUpperCase() ?? '';
  if (!ISO_4217_SHAPE.test(recorded)) {
    throw new DomainException(
      ErrorCode.FINANCE_PROVENANCE_REQUIRED,
      'The linked invoice has no recorded currency',
    );
  }
  const asserted = args.clientCurrency?.trim().toUpperCase();
  if (asserted !== undefined && asserted !== '' && asserted !== recorded) {
    throw new DomainException(
      ErrorCode.FINANCE_CURRENCY_MISMATCH,
      'Payment plan currency does not match the invoice currency',
    );
  }
  return recorded;
}
