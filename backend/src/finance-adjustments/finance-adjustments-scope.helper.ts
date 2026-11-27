import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';

type Reader = Prisma.TransactionClient;

/** Uniform 404 for any id outside the principal's tenant and leaf school. */
export function notInScope(): DomainException {
  return new DomainException(ErrorCode.FINANCE_RESOURCE_NOT_FOUND, 'Not found');
}

export function scopeMismatch(message: string): DomainException {
  return new DomainException(ErrorCode.FINANCE_SCOPE_MISMATCH, message);
}

/** Tenant + leaf-school predicate every feature-18 query carries (FR-001). */
export function leafWhere(p: FinanceAdjustmentsPrincipal): {
  tenant_id: string;
  organization_id: string;
} {
  return { tenant_id: p.tenantId, organization_id: p.organizationId };
}

/** The learner must belong to the principal's tenant AND leaf school. */
export async function assertLearnerInLeaf(
  db: Reader,
  p: FinanceAdjustmentsPrincipal,
  studentId: string,
): Promise<void> {
  const student = await db.students.findFirst({
    where: { id: studentId, ...leafWhere(p) },
    select: { id: true },
  });
  if (!student) throw notInScope();
}

/**
 * The payer must hold a same-tenant relationship to the learner. Payer
 * financial responsibility proper is Feature 21; until it ships the guardian
 * link is the only server-side relationship evidence (see open questions).
 */
export async function assertPayerForLearner(
  db: Reader,
  p: FinanceAdjustmentsPrincipal,
  studentId: string,
  payerRef: string,
): Promise<void> {
  const link = await db.student_guardians.findFirst({
    where: {
      tenant_id: p.tenantId,
      student_id: studentId,
      guardian_id: payerRef,
    },
    select: { id: true },
  });
  if (!link) throw scopeMismatch('Payer is not related to this learner');
}

/**
 * An obligation (invoice) must be in the same tenant and leaf, for the same
 * learner, carry an explicit currency equal to the settlement currency and be
 * issued (never draft or cancelled). A NULL currency is never defaulted.
 */
export async function assertObligationMatches(
  db: Reader,
  p: FinanceAdjustmentsPrincipal,
  obligationId: string,
  studentId: string,
  currency: string,
): Promise<void> {
  const invoice = await db.invoices.findFirst({
    where: { id: obligationId, ...leafWhere(p), deleted_at: null },
    select: { student_id: true, currency: true, status: true },
  });
  if (!invoice) throw notInScope();
  if (invoice.student_id !== studentId) {
    throw scopeMismatch('Obligation belongs to a different learner');
  }
  if (!invoice.currency || invoice.currency.toUpperCase() !== currency) {
    throw new DomainException(
      ErrorCode.FINANCE_CURRENCY_MISMATCH,
      'Obligation currency does not match',
    );
  }
  if (['draft', 'cancelled', 'void', 'voided'].includes(invoice.status)) {
    throw new DomainException(
      ErrorCode.FINANCE_STATE_INVALID,
      'Obligation is not issued',
    );
  }
}

/** Cursor + limit, max 100 per page (FR-002). */
export function boundedLimit(limit?: number): number {
  if (!limit || !Number.isInteger(limit) || limit < 1) return 25;
  return Math.min(limit, 100);
}
