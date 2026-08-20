import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { creditRequired } from './required-invoice-credit.helper';

export interface SettledInstallment {
  id: string;
  amount: unknown;
  due_date: Date;
  status: string;
  paid_date: Date | null;
  payment_id?: string | null;
}

const installmentSelect = {
  id: true,
  amount: true,
  due_date: true,
  status: true,
  paid_date: true,
  payment_id: true,
} as const;

const ISO_4217_SHAPE = /^[A-Z]{3}$/;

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
): Promise<SettledInstallment> {
  // paid_date is @db.Date, so persist the tenant's calendar day rather than the
  // server's UTC day when a new settlement is written.
  const paidDate = new Date(await resolveTenantLocalDate(prisma, tenantId));

  return prisma.$transaction(async (tx) => {
    const [plan] = await tx.$queryRaw<
      Array<{
        id: string;
        status: string;
        invoice_id: string | null;
        student_id: string;
        currency: string;
      }>
    >(
      Prisma.sql`
      SELECT id, status, invoice_id, student_id, currency
      FROM public.payment_plans
      WHERE id = ${planId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND deleted_at IS NULL
      FOR UPDATE
    `,
    );
    if (!plan) {
      throw new NotFoundException(`Payment plan ${planId} not found`);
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

      if (plan.invoice_id) {
        const invoice = await tx.invoices.findFirst({
          where: {
            id: plan.invoice_id,
            tenant_id: tenantId,
            student_id: plan.student_id,
            deleted_at: null,
          },
          select: { currency: true },
        });
        if (!invoice) {
          throw new NotFoundException(`Invoice ${plan.invoice_id} not found`);
        }
        if ((invoice.currency ?? 'KES').toUpperCase() !== currency) {
          throw new BadRequestException(
            'Payment plan currency does not match its invoice currency',
          );
        }
      }

      const payment = await tx.payments.create({
        data: {
          id: installment.id,
          tenant_id: tenantId,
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
      if (plan.invoice_id) {
        await creditRequired(tx, tenantId, plan.invoice_id, installment.amount);
      }
      settled = await tx.payment_installments.update({
        where: { id: installment.id, tenant_id: tenantId },
        data: {
          status: 'paid',
          paid_date: installment.paid_date ?? paidDate,
          paid_amount: installment.amount,
          payment_id: payment.id,
          updated_at: new Date(),
        },
        select: installmentSelect,
      });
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
      await tx.payment_plans.update({
        where: { id: planId, tenant_id: tenantId },
        data: { status: 'completed', updated_at: new Date() },
      });
    }
    return settled;
  });
}
