import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { settlePaymentInstallment } from './payment-installment-settlement.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  emptyDetailedPlanPage,
  listDetailedPlanPage,
  type DetailedPlanPageRequest,
} from './payment-plans-detailed-page.helper';

export interface DetailedInstallment {
  id: string;
  amount: string;
  currency: string;
  due_date: string;
  status: string;
  paid_date: string | null;
}

export interface DetailedPlan {
  id: string;
  total_amount: string;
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
    request: DetailedPlanPageRequest = {},
  ) {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return emptyDetailedPlanPage(request);
    return listDetailedPlanPage(this.prisma, tenantId, actorScope, request);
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
      amount: new Prisma.Decimal(updated.amount ?? 0).toFixed(2),
      currency: updated.currency,
      due_date: updated.due_date.toISOString(),
      status: updated.status,
      paid_date: updated.paid_date ? updated.paid_date.toISOString() : null,
    };
  }
}
