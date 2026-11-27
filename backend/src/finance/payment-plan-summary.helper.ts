import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { readCompleteSet } from '../common/complete-read.helper';
import { PrismaService } from '../prisma/prisma.service';
import { paymentPlanOrganizationWhere } from './finance-organization-scope.helper';
import { assertPaymentInvoiceRelationIdentity } from './payment-invoice-relation-identity.helper';
import {
  assertPaymentPlanScheduleIntegrity,
  type PaymentPlanScheduleIntegrityInput,
} from './payment-plan-schedule-integrity.helper';
import { reconcileCompletedPaymentPlans } from './payment-plan-status-reconciliation.helper';
import { assertPaymentPlanCohortIntegrity } from './payment-plan-list-generation.helper';

type PaymentPlanSummaryRow = PaymentPlanScheduleIntegrityInput & {
  id: string;
  tenant_id: string;
  student_id: string;
  invoice_id: string | null;
  total_amount: Prisma.Decimal;
  currency: string;
  installments_count: number;
  frequency: string;
  status: string;
  created_at: Date;
  invoices: { student_id: string } | null;
};

function mapPlanSummary(plan: PaymentPlanSummaryRow) {
  assertPaymentInvoiceRelationIdentity(plan);
  assertPaymentPlanScheduleIntegrity(plan);
  const schedule = plan.payment_installments;
  return {
    id: plan.id,
    tenant_id: plan.tenant_id,
    student_id: plan.student_id,
    total_amount: plan.total_amount.toFixed(2),
    currency: plan.currency,
    installments: plan.installments_count,
    frequency: plan.frequency,
    status: plan.status,
    payment_schedule: schedule.map((item) => ({
      id: item.id,
      installment_number: item.installment_number,
      due_date: item.due_date.toISOString().slice(0, 10),
      amount: new Prisma.Decimal(item.amount).toFixed(2),
      status: item.status,
    })),
    created_at: plan.created_at.toISOString(),
  };
}

export async function findPaymentPlanSummaries(
  prisma: PrismaService,
  userId: string,
  studentId?: string,
  actorScope?: ActorOrganizationScope,
) {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) return [];
  const tenantId = user.tenant_id;
  return prisma.$transaction(
    async (tx) => {
      await assertPaymentPlanCohortIntegrity(
        tx,
        tenantId,
        actorScope,
        undefined,
        studentId,
      );
      await reconcileCompletedPaymentPlans(tx, tenantId, actorScope, studentId);
      const rows = await readCompleteSet(
        'payment plans visible to this caller',
        (take, cursorId) =>
          tx.payment_plans.findMany({
            where: {
              tenant_id: tenantId,
              deleted_at: null,
              ...(studentId ? { student_id: studentId } : {}),
              ...paymentPlanOrganizationWhere(actorScope, tenantId),
            },
            take,
            ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            include: {
              invoices: { select: { student_id: true } },
              payment_installments: {
                where: { tenant_id: tenantId, deleted_at: null },
                orderBy: [{ installment_number: 'asc' }, { id: 'asc' }],
                take: 61,
                include: {
                  payments: {
                    select: {
                      id: true,
                      tenant_id: true,
                      student_id: true,
                      invoice_id: true,
                      amount: true,
                      status: true,
                      currency: true,
                      deleted_at: true,
                    },
                  },
                },
              },
            },
          }),
        { pageSize: 200, ceiling: 5_000 },
      );
      return rows.map(mapPlanSummary);
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 30_000,
    },
  );
}
