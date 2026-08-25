import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolvePlanInvoiceId } from './payment-plan-invoice-link.helper';
import { reconcileCompletedPaymentPlans } from './payment-plan-status-reconciliation.helper';
import { Prisma } from '@prisma/client';
import { addUtcMonthsClamped } from './payment-plan-date.helper';
import { resolveTenantCalendarDateInput } from '../common/tenant-timezone.util';
import { readCompleteSet } from '../common/complete-read.helper';
import { splitPlanInstallments } from './payment-plan-money.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  organizationIdScopeSql,
  paymentPlanOrganizationWhere,
  studentOrganizationWhere,
} from './finance-organization-scope.helper';

@Injectable()
export class PaymentsPlansService {
  constructor(private prisma: PrismaService) {}

  async findPlans(
    userId: string,
    studentId?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];
    await reconcileCompletedPaymentPlans(
      this.prisma,
      user.tenant_id,
      actorScope,
    );
    const rows = await readCompleteSet(
      'payment plans visible to this caller',
      (take, cursorId) =>
        this.prisma.payment_plans.findMany({
          where: {
            tenant_id: user.tenant_id!,
            deleted_at: null,
            ...(studentId ? { student_id: studentId } : {}),
            ...paymentPlanOrganizationWhere(actorScope),
          },
          take,
          ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        }),
      { pageSize: 200, ceiling: 5_000 },
    );
    return rows.map((p) => ({
      id: p.id,
      tenant_id: p.tenant_id,
      student_id: p.student_id,
      total_amount: new Prisma.Decimal(p.total_amount ?? 0).toFixed(2),
      currency: p.currency,
      installments: p.installments_count,
      frequency: p.frequency,
      status: p.status,
      payment_schedule: [] as Array<{ due_date: string; amount: string }>,
    }));
  }

  async createPaymentPlan(
    tenantId: string,
    data: {
      studentId: string;
      totalAmount: string;
      installmentsCount: number;
      frequency: string;
      startDate: string;
      currency: string;
      /** Invoice this plan pays down; installments credit it as they settle. */
      invoiceId?: string;
    },
    actorScope?: ActorOrganizationScope,
  ) {
    const student = await this.prisma.students.findFirst({
      where: {
        id: data.studentId,
        tenant_id: tenantId,
        deleted_at: null,
        ...studentOrganizationWhere(actorScope),
      },
      select: { id: true, organization_id: true },
    });
    if (!student) {
      throw new NotFoundException(`Student ${data.studentId} not found`);
    }

    const startDate = await resolveTenantCalendarDateInput(
      this.prisma,
      tenantId,
      data.startDate,
    );
    let endDate = new Date(startDate);

    if (data.frequency === 'monthly') {
      endDate = addUtcMonthsClamped(startDate, data.installmentsCount);
    } else if (data.frequency === 'weekly') {
      endDate.setUTCDate(endDate.getUTCDate() + data.installmentsCount * 7);
    } else if (data.frequency === 'termly') {
      endDate = addUtcMonthsClamped(startDate, data.installmentsCount * 4);
    }

    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT s.id FROM students s
        WHERE s.id = ${data.studentId}::uuid
          AND s.tenant_id = ${tenantId}::uuid
          AND s.deleted_at IS NULL
          ${organizationIdScopeSql(Prisma.sql`s.organization_id`, actorScope)}
        FOR UPDATE`);
      if (!locked.length) {
        throw new NotFoundException(`Student ${data.studentId} not found`);
      }

      const linkedInvoiceId = await resolvePlanInvoiceId(
        tx,
        tenantId,
        data.studentId,
        data.invoiceId,
        data.currency,
        data.totalAmount,
        actorScope,
      );

      const existing = await tx.payment_plans.findFirst({
        where: {
          tenant_id: tenantId,
          student_id: data.studentId,
          total_amount: data.totalAmount,
          currency: data.currency,
          installments_count: data.installmentsCount,
          frequency: data.frequency,
          start_date: startDate,
          invoice_id: linkedInvoiceId,
          status: 'active',
          deleted_at: null,
          ...paymentPlanOrganizationWhere(actorScope),
        },
        orderBy: { created_at: 'desc' },
      });
      if (existing) return existing;

      const plan = await tx.payment_plans.create({
        data: {
          tenant_id: tenantId,
          invoice_id: linkedInvoiceId,
          student_id: data.studentId,
          total_amount: data.totalAmount,
          installments_count: data.installmentsCount,
          frequency: data.frequency,
          start_date: startDate,
          end_date: endDate,
          currency: data.currency,
          status: 'active',
        },
      });

      const installmentAmounts = splitPlanInstallments(
        data.totalAmount,
        data.currency,
        data.installmentsCount,
      );

      const installments = Array.from(
        { length: data.installmentsCount },
        (_unused, i) => {
          let dueDate = new Date(startDate);
          if (data.frequency === 'monthly') {
            dueDate = addUtcMonthsClamped(startDate, i);
          } else if (data.frequency === 'weekly') {
            dueDate.setUTCDate(dueDate.getUTCDate() + i * 7);
          } else if (data.frequency === 'termly') {
            dueDate = addUtcMonthsClamped(startDate, i * 4);
          }
          return {
            tenant_id: tenantId,
            payment_plan_id: plan.id,
            installment_number: i + 1,
            amount: installmentAmounts[i],
            due_date: dueDate,
            status: 'pending',
          };
        },
      );

      await tx.payment_installments.createMany({ data: installments });

      return plan;
    });
  }
}
