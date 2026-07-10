import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { staff_leave_balances, Prisma } from '@prisma/client';

@Injectable()
export class LeaveBalanceService {
  constructor(private prisma: PrismaService) {}

  async getBalance(
    staffId: string,
    tenantId: string,
  ): Promise<staff_leave_balances[]> {
    const leaveTypes = [
      'annual',
      'sick',
      'maternity',
      'paternity',
      'unpaid',
      'bereavement',
      'study',
      'other',
    ];
    const balances: staff_leave_balances[] = [];

    for (const leaveType of leaveTypes) {
      const balance = await this.getOrCreateBalance(
        staffId,
        leaveType,
        tenantId,
      );
      balances.push(balance);
    }

    return balances;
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
    let balance = await this.prisma.staff_leave_balances.findUnique({
      where: {
        tenant_id_staff_id_leave_type_year: {
          tenant_id: tenantId,
          staff_id: staffId,
          leave_type: leaveType,
          year,
        },
      },
    });

    if (!balance) {
      const defaultDays: Record<string, number> = {
        annual: 21,
        sick: 14,
        maternity: 90,
        paternity: 14,
        unpaid: 30,
        // Previously absent → these offered types materialized with 0 balance
        // and every request 'Insufficient leave balance'. Give real allocations.
        bereavement: 5,
        study: 10,
        other: 5,
      };

      const totalDays = defaultDays[leaveType] || 0;

      try {
        balance = await this.prisma.staff_leave_balances.create({
          data: {
            staff_id: staffId,
            leave_type: leaveType,
            tenant_id: tenantId,
            year,
            total_days: totalDays,
            used_days: 0,
            remaining_days: totalDays,
          },
        });
      } catch (e) {
        // Concurrent first-load: another request created the row between our
        // findUnique and create → re-fetch instead of surfacing a P2002 500.
        if (
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === 'P2002'
        ) {
          balance = await this.prisma.staff_leave_balances.findUnique({
            where: {
              tenant_id_staff_id_leave_type_year: {
                tenant_id: tenantId,
                staff_id: staffId,
                leave_type: leaveType,
                year,
              },
            },
          });
        } else {
          throw e;
        }
      }
    }

    if (!balance) {
      // A P2002 re-fetch should always resolve the row a concurrent request
      // committed; guard the type and fail loudly if the invariant breaks.
      throw new Error('Leave balance could not be resolved');
    }
    return balance;
  }

  async updateBalance(
    staffId: string,
    leaveType: string,
    daysUsed: number,
    tenantId: string,
  ) {
    const balance = await this.getOrCreateBalance(staffId, leaveType, tenantId);

    return this.prisma.staff_leave_balances.update({
      where: { id: balance.id },
      data: {
        used_days: { increment: daysUsed },
        remaining_days: { decrement: daysUsed },
      },
    });
  }

  async refundBalance(
    staffId: string,
    leaveType: string,
    daysToRefund: number,
    tenantId: string,
  ) {
    const balance = await this.getOrCreateBalance(staffId, leaveType, tenantId);

    return this.prisma.staff_leave_balances.update({
      where: { id: balance.id },
      data: {
        used_days: { decrement: daysToRefund },
        remaining_days: { increment: daysToRefund },
      },
    });
  }
}
