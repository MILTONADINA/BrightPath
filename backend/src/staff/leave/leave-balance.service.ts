import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { staff_leave_balances } from '@prisma/client';
import {
  findOrMaterializeLeaveBalance,
  LEAVE_ENTITLEMENT_SOURCE,
  leaveEntitlementSourceMissing,
  type LeaveEntitlementSource,
  NO_APPROVED_LEAVE_ENTITLEMENT_SOURCE,
} from './leave-entitlement-source.helper';

/** Upper bound on balance rows returned for one staff member and year. */
const BALANCE_LIST_MAX = 100;

/**
 * FR-011: balances exist only where an employer/jurisdiction/contract profile
 * supplied the entitlement. Nothing here seeds a compiled default; a missing
 * source is denied with LEAVE.ENTITLEMENT.SOURCE_MISSING.
 */
@Injectable()
export class LeaveBalanceService {
  private readonly source: LeaveEntitlementSource;

  constructor(
    private prisma: PrismaService,
    @Optional()
    @Inject(LEAVE_ENTITLEMENT_SOURCE)
    source?: LeaveEntitlementSource,
  ) {
    this.source = source ?? NO_APPROVED_LEAVE_ENTITLEMENT_SOURCE;
  }

  /** Existing balances only — reading never materialises an entitlement. */
  async getBalance(
    staffId: string,
    tenantId: string,
    year: number = new Date().getFullYear(),
  ): Promise<staff_leave_balances[]> {
    return this.prisma.staff_leave_balances.findMany({
      where: { tenant_id: tenantId, staff_id: staffId, year },
      orderBy: [{ leave_type: 'asc' }, { id: 'asc' }],
      take: BALANCE_LIST_MAX,
    });
  }

  async getOrCreateBalance(
    staffId: string,
    leaveType: string,
    tenantId: string,
    // Transactional callers pass the leave request's start_date year so the
    // check/debit/refund all target the same balance row; display defaults to
    // the current year.
    year: number = new Date().getFullYear(),
  ): Promise<staff_leave_balances> {
    return findOrMaterializeLeaveBalance(this.prisma, this.source, {
      tenantId,
      staffId,
      leaveType,
      year,
    });
  }

  async updateBalance(
    staffId: string,
    leaveType: string,
    daysUsed: number,
    tenantId: string,
  ) {
    const balance = await this.getOrCreateBalance(staffId, leaveType, tenantId);
    const moved = await this.prisma.staff_leave_balances.updateMany({
      where: { id: balance.id, tenant_id: tenantId, staff_id: staffId },
      data: {
        used_days: { increment: daysUsed },
        remaining_days: { decrement: daysUsed },
      },
    });
    if (moved.count !== 1) throw leaveEntitlementSourceMissing();
    return this.reload(balance.id, tenantId);
  }

  async refundBalance(
    staffId: string,
    leaveType: string,
    daysToRefund: number,
    tenantId: string,
  ) {
    const balance = await this.getOrCreateBalance(staffId, leaveType, tenantId);
    const moved = await this.prisma.staff_leave_balances.updateMany({
      where: { id: balance.id, tenant_id: tenantId, staff_id: staffId },
      data: {
        used_days: { decrement: daysToRefund },
        remaining_days: { increment: daysToRefund },
      },
    });
    if (moved.count !== 1) throw leaveEntitlementSourceMissing();
    return this.reload(balance.id, tenantId);
  }

  private async reload(id: string, tenantId: string) {
    const row = await this.prisma.staff_leave_balances.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!row) throw leaveEntitlementSourceMissing();
    return row;
  }
}
