import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolvePlanInvoiceId } from './payment-plan-invoice-link.helper';
import { Prisma } from '@prisma/client';
import { addUtcMonthsClamped } from './payment-plan-date.helper';
import { resolveTenantCalendarDateInput } from '../common/tenant-timezone.util';
import { splitPlanInstallments } from './payment-plan-money.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  organizationIdScopeSql,
  studentOrganizationWhere,
} from './finance-organization-scope.helper';
import { findPaymentPlanSummaries } from './payment-plan-summary.helper';
import { lockAndAssertPaymentPlanRelations } from './finance-exact-payment-plan-guard.helper';
import { resolveServerPlanCurrency } from './payment-plan-currency.helper';

@Injectable()
export class PaymentsPlansService {
  constructor(private prisma: PrismaService) {}

  async findPlans(
    userId: string,
    studentId?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return findPaymentPlanSummaries(this.prisma, userId, studentId, actorScope);
  }

  async createPaymentPlan(
    tenantId: string,
    data: {
      studentId: string;
      totalAmount: string;
      installmentsCount: number;
      frequency: string;
      startDate: string;
      /** Client assertion only; the stored currency is the invoice's. */
      currency?: string;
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
        ...studentOrganizationWhere(actorScope, tenantId),
      },
      select: { id: true, organization_id: true },
    });
    if (!student) {
      throw new NotFoundException(`Student ${data.studentId} not found`);
    }

    // FR-009: currency is server-owned (the linked invoice's), never the
    // client's and never a compiled column default.
    const currency = await resolveServerPlanCurrency(this.prisma, {
      tenantId,
      studentId: data.studentId,
      invoiceId: data.invoiceId,
      clientCurrency: data.currency,
      actorScope,
    });

    // Compute the exact schedule before opening a transaction. Three-decimal
    // currencies cannot be represented by the current Decimal(10,2)
    // installment column, so they must fail before any plan row is written.
    const installmentAmounts = splitPlanInstallments(
      data.totalAmount,
      currency,
      data.installmentsCount,
    );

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

      // Resolve an exact active replay before reserving invoice headroom. The
      // replay already owns the reservation; counting it as a new schedule
      // would make a harmless retry look like an over-commit.
      const existing = await tx.payment_plans.findFirst({
        where: {
          tenant_id: tenantId,
          student_id: data.studentId,
          total_amount: data.totalAmount,
          currency,
          installments_count: data.installmentsCount,
          frequency: data.frequency,
          start_date: startDate,
          invoice_id: data.invoiceId ?? null,
          status: 'active',
          deleted_at: null,
        },
        orderBy: { created_at: 'desc' },
      });
      if (existing) {
        await lockAndAssertPaymentPlanRelations(tx, {
          tenantId,
          planId: existing.id,
          context: 'Payment-plan replay',
          actorScope,
        });
        return existing;
      }

      const linkedInvoiceId = await resolvePlanInvoiceId(
        tx,
        tenantId,
        data.studentId,
        data.invoiceId,
        currency,
        data.totalAmount,
        actorScope,
      );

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
          currency,
          status: 'active',
        },
      });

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

      await lockAndAssertPaymentPlanRelations(tx, {
        tenantId,
        planId: plan.id,
        context: 'Created payment plan',
        actorScope,
      });

      return plan;
    });
  }
}
