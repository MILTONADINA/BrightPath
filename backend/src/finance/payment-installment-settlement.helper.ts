import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { creditLockedRequired } from './required-invoice-credit.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  paymentPlanOrganizationWhere,
} from './finance-organization-scope.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';
import { lockAndAssertPaymentPlanRelations } from './finance-exact-payment-plan-guard.helper';

export interface SettledInstallment {
  id: string;
  amount: Prisma.Decimal.Value;
  currency: string;
  due_date: Date;
  status: string;
  paid_date: Date | null;
  payment_id?: string | null;
  payments?: { currency: string | null } | null;
}

const installmentSelect = {
  id: true,
  amount: true,
  due_date: true,
  status: true,
  paid_date: true,
  payment_id: true,
  payments: { select: { currency: true } },
} as const;

const ISO_4217_SHAPE = /^[A-Z]{3}$/;
const OUTSTANDING_INVOICE_STATUS_SET = new Set<string>(
  OUTSTANDING_INVOICE_STATUSES,
);
const NON_SETTLEABLE_PLAN_STATUSES = new Set(['cancelled', 'void']);

/**
 * Resolve the currency to stamp on the settlement payment row.
 *
 * payment_plans.currency is an unbounded TEXT column but payments.currency is
 * VARCHAR(3), so any longer value that made it onto a plan row turns the
 * settlement INSERT into a driver-level 22001 (string data right truncation).
 * That surfaces as a 500 and repeats on every retry, so the plan can never be
 * settled again.
 *
 * Recover the cases that are genuinely recoverable — surrounding whitespace and
 * lower case both denote the same currency — and reject anything else with an
 * actionable 400 that names the offending value. We deliberately do NOT
 * truncate to three characters or substitute the 'KES' default for a non-empty
 * value: either would silently relabel real money on a receipt.
 */
function settlementCurrency(planCurrency: string | null | undefined): string {
  const normalized = (planCurrency ?? '').trim().toUpperCase();
  if (!normalized) return 'KES';
  if (!ISO_4217_SHAPE.test(normalized)) {
    throw new BadRequestException(
      `Payment plan currency "${planCurrency}" is not a 3-letter ISO 4217 code`,
    );
  }
  return normalized;
}

function responseCurrency(
  planCurrency: string | null | undefined,
  paymentCurrency: string | null | undefined,
): string {
  try {
    return settlementCurrency(paymentCurrency ?? planCurrency);
  } catch {
    // A historical already-settled row can outlive a malformed plan label.
    // Its linked payment remains the authoritative unit; a missing relation in
    // a legacy test/double has no safer evidence than the platform default.
    return 'KES';
  }
}

/**
 * Settle one installment while holding the parent plan's row lock.
 *
 * The stable parent lock serializes concurrent payments for different
 * installments in the same plan. Without it, two transactions settling the
 * final two installments can each miss the other's uncommitted write and both
 * leave the plan active. Rechecking completion even for an already-paid retry
 * also repairs plans stranded by that old race or the earlier non-atomic path.
 */
export async function settlePaymentInstallment(
  prisma: PrismaService,
  tenantId: string,
  planId: string,
  installmentId: string,
  processedBy: string,
  actorScope?: ActorOrganizationScope,
): Promise<SettledInstallment> {
  // paid_date is @db.Date, so persist the tenant's calendar day rather than the
  // server's UTC day when a new settlement is written.
  const paidDate = new Date(await resolveTenantLocalDate(prisma, tenantId));

  return prisma.$transaction(
    async (tx) => {
      const plan = await lockAndAssertPaymentPlanRelations(tx, {
        tenantId,
        planId,
        context: 'Installment settlement plan',
        actorScope,
      });
      if (NON_SETTLEABLE_PLAN_STATUSES.has(plan.status)) {
        throw new BadRequestException(
          `Payment plan ${planId} is ${plan.status} and cannot accept installment settlements`,
        );
      }

      const installment = await tx.payment_installments.findFirst({
        where: {
          id: installmentId,
          tenant_id: tenantId,
          payment_plan_id: planId,
          deleted_at: null,
        },
        select: installmentSelect,
      });
      if (!installment) {
        throw new NotFoundException(`Installment ${installmentId} not found`);
      }

      let settled = installment;
      if (!installment.payment_id) {
        // Resolved inside the write branch only: an already-settled installment
        // being retried must still be able to close out its plan below, even if
        // the plan carries a currency this path would refuse to write.
        const currency = settlementCurrency(plan.currency);

        const invoiceLock = plan.invoice_id
          ? await lockAndAssertInvoiceRelations(tx, {
              tenantId,
              invoiceId: plan.invoice_id,
              context: 'Installment settlement invoice',
              actorScope,
            })
          : null;
        if (plan.invoice_id) {
          const invoice = await tx.invoices.findFirst({
            where: {
              id: plan.invoice_id,
              tenant_id: tenantId,
              student_id: plan.student_id,
              deleted_at: null,
              ...invoiceOrganizationWhere(actorScope, tenantId),
            },
            select: {
              currency: true,
              status: true,
              total_amount: true,
              amount_paid: true,
            },
          });
          if (!invoice) {
            throw new NotFoundException(`Invoice ${plan.invoice_id} not found`);
          }
          if ((invoice.currency ?? 'KES').toUpperCase() !== currency) {
            throw new BadRequestException(
              'Payment plan currency does not match its invoice currency',
            );
          }
          const open = new Prisma.Decimal(invoice.total_amount ?? 0).minus(
            invoice.amount_paid ?? 0,
          );
          if (
            !OUTSTANDING_INVOICE_STATUS_SET.has(invoice.status) ||
            open.lessThan(installment.amount ?? 0)
          ) {
            throw new BadRequestException(
              'The linked invoice is no longer outstanding for this installment',
            );
          }
        }

        const payment = await tx.payments.create({
          data: {
            id: installment.id,
            tenant_id: tenantId,
            organization_id: plan.organization_id,
            receipt_number: `INST-${installment.id}`,
            student_id: plan.student_id,
            invoice_id: plan.invoice_id,
            amount: installment.amount,
            currency,
            payment_method: 'manual_installment',
            payment_reference: `installment:${installment.id}`,
            payment_date: paidDate,
            processed_by: processedBy,
            status: 'completed',
            notes: `Payment plan ${planId} installment`,
          },
        });
        if (invoiceLock) {
          await creditLockedRequired(tx, invoiceLock, installment.amount);
        }
        settled = await tx.payment_installments.update({
          where: {
            id: installment.id,
            tenant_id: tenantId,
            payment_plan_id: planId,
          },
          data: {
            status: 'paid',
            paid_date: installment.paid_date ?? paidDate,
            paid_amount: installment.amount,
            payment_id: payment.id,
            updated_at: new Date(),
          },
          select: installmentSelect,
        });
        await lockAndAssertPaymentRelations(tx, {
          tenantId,
          paymentId: payment.id,
          context: 'Installment settlement payment final state',
          actorScope,
        });
        if (invoiceLock) {
          await lockAndAssertInvoiceRelations(tx, {
            tenantId,
            invoiceId: invoiceLock.invoiceId,
            context: 'Installment settlement invoice final state',
            actorScope,
          });
        }
      }

      const stillOpen = await tx.payment_installments.count({
        where: {
          tenant_id: tenantId,
          payment_plan_id: planId,
          deleted_at: null,
          status: { not: 'paid' },
        },
      });
      if (stillOpen === 0 && plan.status !== 'completed') {
        const completed = await tx.payment_plans.updateMany({
          where: {
            id: planId,
            tenant_id: tenantId,
            ...paymentPlanOrganizationWhere(actorScope, tenantId),
          },
          data: { status: 'completed', updated_at: new Date() },
        });
        if (completed.count !== 1) {
          throw new NotFoundException(`Payment plan ${planId} not found`);
        }
      }
      await lockAndAssertPaymentPlanRelations(tx, {
        tenantId,
        planId,
        context: 'Installment settlement plan final state',
        actorScope,
      });
      return {
        ...settled,
        currency: responseCurrency(plan.currency, settled.payments?.currency),
      };
    },
    {
      // The exact plan/payment/invoice graph proof intentionally locks and
      // validates the complete cohort. A cold applied-schema run can exceed
      // Prisma's 5s interactive-transaction default, so use the same bounded
      // finance-writer budget as the reconciliation writers.
      timeout: 10_000,
    },
  );
}
