import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { settlePaymentInstallment } from './payment-installment-settlement.helper';
import { reconcileCompletedPaymentPlans } from './payment-plan-status-reconciliation.helper';
import {
  CompleteReadBudget,
  readCompleteSet,
} from '../common/complete-read.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentPlanOrganizationWhere } from './finance-organization-scope.helper';

/**
 * INV-TRUTH-004: the portal's Payment Plans tab sums `total_amount` into
 * "Total Expected" and the paid instalments into "Total Collected" across the
 * WHOLE array it receives. `take: 200` ordered by `created_at desc` therefore
 * published the newest 200 plans as the tenant's finance totals, and the
 * nested `take: 100` under-counted collection a second time on long schedules.
 * Both caps are gone; INV-TRUTH-006 ceilings replace them.
 */
const PLAN_READ_BUDGET: CompleteReadBudget = { pageSize: 200, ceiling: 5_000 };

/** Longest schedule a single plan may carry before its collected total would
 *  itself be summed off a truncated page. */
const MAX_INSTALLMENTS_PER_PLAN = 500;

/** Refuse to publish a plan whose schedule came back truncated: "Total
 *  Collected" is a sum over these rows, so a short list under-reports money. */
function assertWholeSchedule<T>(planId: string, schedule: T[]): T[] {
  if (schedule.length > MAX_INSTALLMENTS_PER_PLAN) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      `Payment plan ${planId} carries more than ${MAX_INSTALLMENTS_PER_PLAN} ` +
        `instalments; its collected total cannot be reported completely.`,
      { planId, ceiling: MAX_INSTALLMENTS_PER_PLAN },
    );
  }
  return schedule;
}

export interface DetailedInstallment {
  id: string;
  amount: number; // justified: presentation DTO converted only after Decimal arithmetic
  due_date: string;
  status: string;
  paid_date: string | null;
}

export interface DetailedPlan {
  id: string;
  // justified: read projection for the plan list — the stored column stays
  // @db.Decimal; this is the already-converted number the API emits.
  total_amount: number; // justified: read projection; the column stays @db.Decimal
  /** INV-MONEY-001: installment amounts inherit the parent plan's per-row unit. */
  currency: string;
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
  async findDetailedPlans(
    userId: string,
    actorScope?: ActorOrganizationScope,
  ): Promise<DetailedPlan[]> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return [];
    await reconcileCompletedPaymentPlans(this.prisma, tenantId, actorScope);
    const rows = await readCompleteSet(
      'this tenant’s payment plans',
      (take, cursorId) =>
        this.prisma.payment_plans.findMany({
          where: {
            tenant_id: tenantId,
            deleted_at: null,
            ...paymentPlanOrganizationWhere(actorScope),
          },
          take,
          ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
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
              // +1 so an over-long schedule is DETECTED rather than silently
              // truncated into an under-reported "Total Collected".
              take: MAX_INSTALLMENTS_PER_PLAN + 1,
            },
          },
        }),
      PLAN_READ_BUDGET,
    );
    return rows.map((p) => ({
      id: p.id,
      total_amount: Number(p.total_amount ?? 0),
      // payment_installments has no currency column; the plan owns the unit.
      currency: p.currency,
      status: p.status,
      student: {
        first_name: p.students?.first_name ?? 'Unknown',
        last_name: p.students?.last_name ?? 'Student',
        admission_number: p.students?.admission_number ?? 'N/A',
      },
      installments: assertWholeSchedule(p.id, p.payment_installments).map(
        (i) => ({
          id: i.id,
          amount: Number(i.amount ?? 0),
          due_date: i.due_date.toISOString(),
          status: i.status,
          paid_date: i.paid_date ? i.paid_date.toISOString() : null,
        }),
      ),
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
    actorScope?: ActorOrganizationScope,
  ): Promise<DetailedInstallment> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) {
      throw new NotFoundException(`Payment plan ${planId} not found`);
    }
    const updated = await settlePaymentInstallment(
      this.prisma,
      tenantId,
      planId,
      installmentId,
      userId,
      actorScope,
    );

    return {
      id: updated.id,
      amount: Number(updated.amount ?? 0),
      due_date: updated.due_date.toISOString(),
      status: updated.status,
      paid_date: updated.paid_date ? updated.paid_date.toISOString() : null,
    };
  }
}
