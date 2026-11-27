import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from '../finance-adjustments/finance-adjustments-admission.guard';
import { notInScope } from '../finance-adjustments/finance-adjustments-scope.helper';
import { requireExplicitCurrency } from './currency-default';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';

/** The legacy payment facts the FR-028 R1 delegation re-points at the ledger. */
export interface LegacySettlementInput {
  /** Inventory route template; provenance only, never a concrete path. */
  route: string;
  paymentMethod: string;
  reference: string | undefined;
  amount: string;
  capturedOn: string | undefined;
  studentId: string | undefined;
  invoiceId: string | undefined;
}

export interface SettlementContext {
  studentId: string;
  currency: string;
  obligationId?: string;
}

/**
 * Learner, currency and proposed obligation for a legacy payment.
 *
 * An invoice is read in the principal's tenant AND leaf school (Prisma uses
 * service_role, so the predicate is explicit). Its own explicit currency is
 * used — never the tenant's — and the invoice is only PROPOSED for allocation:
 * the settlement stays visibly unallocated and no invoice column is written.
 */
export async function resolveSettlementContext(
  prisma: PrismaService,
  principal: FinanceAdjustmentsPrincipal,
  input: LegacySettlementInput,
): Promise<SettlementContext> {
  if (input.invoiceId) {
    const invoice = await prisma.invoices.findFirst({
      where: {
        id: input.invoiceId,
        tenant_id: principal.tenantId,
        organization_id: principal.organizationId,
        deleted_at: null,
      },
      select: { student_id: true, currency: true },
    });
    if (!invoice) throw notInScope();
    if (input.studentId && input.studentId !== invoice.student_id) {
      throw new DomainException(
        ErrorCode.FINANCE_LEARNER_MISMATCH,
        'The invoice belongs to a different learner',
      );
    }
    return {
      studentId: invoice.student_id,
      currency: requireExplicitCurrency(invoice.currency, 'invoice'),
      obligationId: input.invoiceId,
    };
  }
  if (!input.studentId) throw notInScope();
  return {
    studentId: input.studentId,
    currency: await resolveTenantCurrency(prisma, principal.tenantId),
  };
}

/**
 * The payer of record for the learner: the primary guardian link, read in the
 * tenant. A learner with several links and no primary one is refused — this
 * delegation never guesses whose money a settlement belongs to.
 */
export async function resolvePayer(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
): Promise<string> {
  const links = await prisma.student_guardians.findMany({
    where: { tenant_id: tenantId, student_id: studentId },
    select: { guardian_id: true, is_primary_contact: true },
    orderBy: [{ is_primary_contact: 'desc' }, { created_at: 'asc' }],
    take: 2,
  });
  if (links.length === 0) {
    throw new DomainException(
      ErrorCode.FINANCE_PAYER_MISMATCH,
      'The learner has no related payer',
    );
  }
  if (links[0].is_primary_contact || links.length === 1) {
    return links[0].guardian_id;
  }
  throw new DomainException(
    ErrorCode.FINANCE_PAYER_MISMATCH,
    'The learner has several payers and none is primary',
  );
}
