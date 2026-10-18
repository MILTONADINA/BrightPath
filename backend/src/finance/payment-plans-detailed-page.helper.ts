import { Prisma } from '@prisma/client';
import { BadRequestException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { paymentPlanOrganizationWhere } from './finance-organization-scope.helper';
import {
  assertSameReportGeneration,
  decodeReportGenerationCursor,
  toGenerationBoundPage,
} from './report-generation-cursor.helper';
import {
  EMPTY_PAYMENT_PLAN_GENERATION,
  assertPaymentPlanCohortIntegrity,
  paymentPlanListGeneration,
} from './payment-plan-list-generation.helper';
import { assertPaymentInvoiceRelationIdentity } from './payment-invoice-relation-identity.helper';
import { assertPaymentPlanScheduleIntegrity } from './payment-plan-schedule-integrity.helper';
import { reconcileCompletedPaymentPlans } from './payment-plan-status-reconciliation.helper';

export type DetailedPlanPageRequest = { limit?: number; after?: string };

const MAX_INSTALLMENTS_PER_PLAN = 500;

const limitFor = (value?: number) =>
  Math.min(Math.max(Number(value) || 20, 1), 100); // justified: bounded pagination count, not money.

function wholeSchedule<T>(planId: string, schedule: T[]): T[] {
  if (schedule.length > MAX_INSTALLMENTS_PER_PLAN) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      `Payment plan ${planId} carries more than ${MAX_INSTALLMENTS_PER_PLAN} instalments; its progress cannot be reported completely.`,
      { planId, ceiling: MAX_INSTALLMENTS_PER_PLAN },
    );
  }
  return schedule;
}

export const emptyDetailedPlanPage = (
  request: DetailedPlanPageRequest = {},
) => {
  const limit = limitFor(request.limit);
  return {
    data: [],
    meta: {
      total: 0,
      limit,
      hasMore: false,
      nextCursor: null,
      generation: EMPTY_PAYMENT_PLAN_GENERATION,
      statusCounts: {} as Record<string, number>,
    },
  };
};

export async function listDetailedPlanPage(
  prisma: PrismaService,
  tenantId: string,
  actorScope: ActorOrganizationScope | undefined,
  request: DetailedPlanPageRequest = {},
) {
  const limit = limitFor(request.limit);
  const where: Prisma.payment_plansWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    AND: [
      { students: { is: { tenant_id: tenantId } } },
      paymentPlanOrganizationWhere(actorScope, tenantId),
    ],
  };
  const cursor = decodeReportGenerationCursor(request.after);
  if (
    cursor &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      cursor.id,
    )
  ) {
    throw new BadRequestException('Invalid payment-plan pagination cursor');
  }

  return prisma.$transaction(
    async (tx) => {
      await assertPaymentPlanCohortIntegrity(tx, tenantId, actorScope);
      await reconcileCompletedPaymentPlans(tx, tenantId, actorScope);
      const generation = await paymentPlanListGeneration(
        tx,
        tenantId,
        actorScope,
      );
      assertSameReportGeneration(cursor, generation);
      if (cursor) {
        const anchor = await tx.payment_plans.findFirst({
          where: { ...where, id: cursor.id },
          select: { id: true },
        });
        if (!anchor) {
          throw new BadRequestException(
            'Invalid payment-plan pagination cursor',
          );
        }
      }
      const [rows, total, grouped] = await Promise.all([
        tx.payment_plans.findMany({
          where,
          take: limit + 1,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          ...(cursor ? { cursor: { id: cursor.id }, skip: 0 } : {}),
          include: {
            invoices: { select: { student_id: true } },
            students: {
              select: {
                first_name: true,
                last_name: true,
                admission_number: true,
              },
            },
            payment_installments: {
              where: { tenant_id: tenantId, deleted_at: null },
              orderBy: { installment_number: 'asc' },
              take: MAX_INSTALLMENTS_PER_PLAN + 1,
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
        tx.payment_plans.count({ where }),
        tx.payment_plans.groupBy({
          by: ['status'],
          where,
          orderBy: { status: 'asc' },
          _count: { _all: true },
        }),
      ]);
      rows.forEach((plan) => {
        assertPaymentInvoiceRelationIdentity(plan);
        wholeSchedule(plan.id, plan.payment_installments);
        assertPaymentPlanScheduleIntegrity(plan);
      });
      const page = toGenerationBoundPage(rows, limit, total, generation);
      return {
        data: page.data.map((plan) => ({
          id: plan.id,
          total_amount: new Prisma.Decimal(plan.total_amount ?? 0).toFixed(2),
          currency: plan.currency,
          status: plan.status,
          student: {
            first_name: plan.students.first_name,
            last_name: plan.students.last_name,
            admission_number: plan.students.admission_number,
          },
          installments: plan.payment_installments.map((installment) => ({
            id: installment.id,
            amount: new Prisma.Decimal(installment.amount ?? 0).toFixed(2),
            currency: plan.currency,
            due_date: installment.due_date.toISOString().slice(0, 10),
            status: installment.status,
            paid_date: installment.paid_date
              ? installment.paid_date.toISOString().slice(0, 10)
              : null,
          })),
        })),
        meta: {
          ...page.meta,
          statusCounts: Object.fromEntries(
            (
              grouped as Array<{
                status: string | null;
                _count: { _all: number };
              }>
            ).map((entry) => [entry.status ?? 'unknown', entry._count._all]),
          ),
        },
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}
