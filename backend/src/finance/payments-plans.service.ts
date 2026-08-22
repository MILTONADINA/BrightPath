import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolvePlanInvoiceId } from './payment-plan-invoice-link.helper';
import { toDateOnly } from '../counseling/counseling.helpers';
import { reconcileCompletedPaymentPlans } from './payment-plan-status-reconciliation.helper';
// Native setUTCMonth rolls Jan 31 straight into March. Clamp to the target
// month's last day so a monthly installment never silently skips February.
function addUtcMonthsClamped(source: Date, months: number): Date {
  const result = new Date(source);
  const intendedDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(intendedDay, lastDay));
  return result;
}

@Injectable()
export class PaymentsPlansService {
  constructor(private prisma: PrismaService) {}

  /** Payment plans for the caller's tenant (optionally a single student). */
  async findPlans(userId: string, studentId?: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];
    await reconcileCompletedPaymentPlans(this.prisma, user.tenant_id);
    const rows = await this.prisma.payment_plans.findMany({
      where: {
        tenant_id: user.tenant_id,
        deleted_at: null,
        ...(studentId ? { student_id: studentId } : {}),
      },
      take: 200,
      orderBy: { created_at: 'desc' },
    });
    return rows.map((p) => ({
      id: p.id,
      tenant_id: p.tenant_id,
      student_id: p.student_id,
      total_amount: Number(p.total_amount ?? 0),
      // INV-MONEY-001: the unit is per plan; dropping it made every Decimal obligation unitless.
      currency: p.currency,
      installments: p.installments_count,
      frequency: p.frequency,
      status: p.status,
      payment_schedule: [] as Array<{ due_date: string; amount: number }>, // justified: response shape only; amounts are formatted at the edge, never summed here
    }));
  }

  async createPaymentPlan(
    tenantId: string,
    data: {
      studentId: string;
      // justified: validated DTO number; the installment rows it derives are
      // written to @db.Decimal columns.
      totalAmount: number; // justified: validated DTO number; rows written as Decimal
      installmentsCount: number;
      frequency: string;
      startDate: string;
      currency: string;
      /** Invoice this plan pays down; installments credit it as they settle. */
      invoiceId?: string;
    },
  ) {
    // Cross-tenant FK-on-create guard: studentId is client-supplied (the
    // PARENT role can reach this endpoint). Because the DB role bypasses RLS,
    // the FK alone only proves the student exists in SOME tenant — confirm it
    // belongs to the caller's tenant before stamping plan/installment rows,
    // mirroring counseling.helpers assertStudentInTenant.
    const student = await this.prisma.students.findFirst({
      where: { id: data.studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException(`Student ${data.studentId} not found`);
    }

    // @db.Date columns are date-only: parse the start as explicit UTC midnight
    // and do ALL arithmetic with UTC mutators so the stored day can't drift on
    // non-UTC servers (toDateOnly == counseling.helpers, the shared parser).
    const startDate = toDateOnly(data.startDate);
    let endDate = new Date(startDate);

    if (data.frequency === 'monthly') {
      endDate = addUtcMonthsClamped(startDate, data.installmentsCount);
    } else if (data.frequency === 'weekly') {
      endDate.setUTCDate(endDate.getUTCDate() + data.installmentsCount * 7);
    } else if (data.frequency === 'termly') {
      endDate = addUtcMonthsClamped(startDate, data.installmentsCount * 4);
    }

    return this.prisma.$transaction(async (tx) => {
      // Serialize the natural-key check on the stable student row. Without this
      // lock, two concurrent submits both observe "no plan" and each create a
      // full installment schedule, double-billing the student.
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM students
        WHERE id = ${data.studentId}::uuid
          AND tenant_id = ${tenantId}::uuid
          AND deleted_at IS NULL
        FOR UPDATE`;
      if (!locked.length) {
        throw new NotFoundException(`Student ${data.studentId} not found`);
      }

      // Resolve the invoice BEFORE the idempotency lookup: the link is part of
      // the plan's identity. Matching on everything except invoice_id would
      // hand back a plan attached to a different invoice (or to none) and
      // silently discard the caller's link — the request would look like it
      // succeeded while installments still credited nothing.
      const linkedInvoiceId = await resolvePlanInvoiceId(
        tx,
        tenantId,
        data.studentId,
        data.invoiceId,
        data.currency,
      );

      // Currency is part of the natural key: reusing a KES plan for a later USD
      // request returns the wrong monetary obligation and installment currency.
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
        },
        orderBy: { created_at: 'desc' },
      });
      if (existing) return existing;

      const plan = await tx.payment_plans.create({
        data: {
          tenant_id: tenantId,
          // Without this the settlement path's credit branch is unreachable:
          // installments record a payment but never reduce the invoice.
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

      // Safe integer arithmetic to avoid floating-point errors
      const totalCents = Math.round(data.totalAmount * 100);
      const baseCents = Math.floor(totalCents / data.installmentsCount);
      const lastCents = totalCents - baseCents * (data.installmentsCount - 1);
      const baseAmount = baseCents / 100;
      const lastAmount = lastCents / 100;

      // F-019: build all installment rows up-front and insert them with a single
      // createMany instead of N per-row creates inside the transaction.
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
          const isLast = i === data.installmentsCount - 1;
          return {
            // R9-13: stamp tenant_id so these schedule rows are tenant-scoped
            // (the column + FK + index exist for isolation/RLS); the parent
            // plan already carries tenantId and it is in scope here.
            tenant_id: tenantId,
            payment_plan_id: plan.id,
            installment_number: i + 1,
            amount: isLast ? lastAmount : baseAmount,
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
