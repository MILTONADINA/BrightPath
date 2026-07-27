import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

export interface DetailedInstallment {
  id: string;
  amount: number;
  due_date: string;
  status: string;
  paid_date: string | null;
}

export interface DetailedPlan {
  id: string;
  total_amount: number;
  status: string;
  student: {
    first_name: string;
    last_name: string;
    admission_number: string;
  };
  installments: DetailedInstallment[];
}

/**
 * Detail-read + installment write surface backing the portal Payment Plans tab.
 * Split out of PaymentsPlansService to keep both files under the 200-line cap.
 */
@Injectable()
export class PaymentInstallmentsService {
  constructor(private prisma: PrismaService) {}

  private async tenantOf(userId: string): Promise<string | null> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return user?.tenant_id ?? null;
  }

  /** Plans for the caller's tenant with their student + installment schedule. */
  async findDetailedPlans(userId: string): Promise<DetailedPlan[]> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.payment_plans.findMany({
      where: { tenant_id: tenantId, deleted_at: null },
      take: 200,
      orderBy: { created_at: 'desc' },
      include: {
        students: {
          select: {
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        payment_installments: {
          where: { deleted_at: null },
          orderBy: { installment_number: 'asc' },
          take: 100,
        },
      },
    });
    return rows.map((p) => ({
      id: p.id,
      total_amount: Number(p.total_amount ?? 0),
      status: p.status,
      student: {
        first_name: p.students?.first_name ?? 'Unknown',
        last_name: p.students?.last_name ?? 'Student',
        admission_number: p.students?.admission_number ?? 'N/A',
      },
      installments: p.payment_installments.map((i) => ({
        id: i.id,
        amount: Number(i.amount ?? 0),
        due_date: i.due_date.toISOString(),
        status: i.status,
        paid_date: i.paid_date ? i.paid_date.toISOString() : null,
      })),
    }));
  }

  /**
   * Mark a single installment paid. tenant_id and the plan→installment link are
   * verified server-side (the DB role bypasses RLS) before the write, so a
   * caller cannot settle another tenant's — or an unrelated plan's — schedule.
   * When the last open installment is settled the parent plan flips to
   * 'completed'.
   */
  async markInstallmentPaid(
    userId: string,
    planId: string,
    installmentId: string,
  ): Promise<DetailedInstallment> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) {
      throw new NotFoundException(`Payment plan ${planId} not found`);
    }
    const plan = await this.prisma.payment_plans.findFirst({
      where: { id: planId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!plan) {
      throw new NotFoundException(`Payment plan ${planId} not found`);
    }
    const installment = await this.prisma.payment_installments.findFirst({
      where: {
        id: installmentId,
        payment_plan_id: planId,
        deleted_at: null,
      },
      select: {
        id: true,
        amount: true,
        due_date: true,
        status: true,
        paid_date: true,
      },
    });
    if (!installment) {
      throw new NotFoundException(`Installment ${installmentId} not found`);
    }
    // A retry after settlement must preserve the original paid calendar day.
    // Re-running the write used to replace paid_date with "today", corrupting
    // installment history whenever a bursar retried an already-successful call.
    if (installment.status === 'paid') {
      return {
        id: installment.id,
        amount: Number(installment.amount ?? 0),
        due_date: installment.due_date.toISOString(),
        status: installment.status,
        paid_date: installment.paid_date
          ? installment.paid_date.toISOString()
          : null,
      };
    }

    // paid_date is @db.Date: write the tenant-local calendar date at
    // UTC-midnight, else `new Date()` truncates to the UTC day and an
    // east-of-UTC tenant near local midnight records the wrong date.
    const paidDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );

    // Atomic: marking the installment paid and flipping the parent plan to
    // 'completed' must commit together. Run separately, a crash between the two
    // strands the plan as 'active' forever (the installment is already 'paid',
    // so nothing ever re-triggers completion) — a permanent status drift.
    const updated = await this.prisma.$transaction(async (tx) => {
      const inst = await tx.payment_installments.update({
        where: { id: installment.id },
        data: {
          status: 'paid',
          paid_date: paidDate,
          paid_amount: installment.amount,
          updated_at: new Date(),
        },
        select: {
          id: true,
          amount: true,
          due_date: true,
          status: true,
          paid_date: true,
        },
      });

      const stillOpen = await tx.payment_installments.count({
        where: {
          payment_plan_id: planId,
          deleted_at: null,
          status: { not: 'paid' },
        },
      });
      if (stillOpen === 0) {
        await tx.payment_plans.update({
          where: { id: planId },
          data: { status: 'completed', updated_at: new Date() },
        });
      }
      return inst;
    });

    return {
      id: updated.id,
      amount: Number(updated.amount ?? 0),
      due_date: updated.due_date.toISOString(),
      status: updated.status,
      paid_date: updated.paid_date ? updated.paid_date.toISOString() : null,
    };
  }
}
