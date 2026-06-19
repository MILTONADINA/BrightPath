import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toDateOnly } from '../counseling/counseling.helpers';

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
      installments: p.installments_count,
      frequency: p.frequency,
      status: p.status,
      payment_schedule: [] as Array<{ due_date: string; amount: number }>,
    }));
  }

  async createPaymentPlan(
    tenantId: string,
    data: {
      studentId: string;
      totalAmount: number;
      installmentsCount: number;
      frequency: string;
      startDate: string;
      currency: string;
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
    const endDate = new Date(startDate);

    if (data.frequency === 'monthly') {
      endDate.setUTCMonth(endDate.getUTCMonth() + data.installmentsCount);
    } else if (data.frequency === 'weekly') {
      endDate.setUTCDate(endDate.getUTCDate() + data.installmentsCount * 7);
    } else if (data.frequency === 'termly') {
      endDate.setUTCMonth(endDate.getUTCMonth() + data.installmentsCount * 4);
    }

    // R79 idempotency: a double-submit would insert a 2nd active plan plus its
    // installments and double-bill the student. Short-circuit to an existing
    // active plan with the same natural key rather than creating a duplicate.
    const existing = await this.prisma.payment_plans.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: data.studentId,
        total_amount: data.totalAmount,
        installments_count: data.installmentsCount,
        frequency: data.frequency,
        start_date: startDate,
        status: 'active',
        deleted_at: null,
      },
      orderBy: { created_at: 'desc' },
    });
    if (existing) return existing;

    return this.prisma.$transaction(async (tx) => {
      const plan = await tx.payment_plans.create({
        data: {
          tenant_id: tenantId,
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
          const dueDate = new Date(startDate);
          if (data.frequency === 'monthly') {
            dueDate.setUTCMonth(dueDate.getUTCMonth() + i);
          } else if (data.frequency === 'weekly') {
            dueDate.setUTCDate(dueDate.getUTCDate() + i * 7);
          } else if (data.frequency === 'termly') {
            dueDate.setUTCMonth(dueDate.getUTCMonth() + i * 4);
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
