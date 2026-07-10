import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * LeaveBalanceTxHelper — adjusts a staff leave balance ON a supplied prisma
 * transaction handle so the balance write commits/rolls back together with the
 * leave-request status flip (R6-06). Extracted from LeaveRequestsService to keep
 * that service under the backend god-file limit while preserving atomicity.
 *
 * sign = -1 debits (approve), sign = +1 refunds (cancel of an approved request).
 */
@Injectable()
export class LeaveBalanceTxHelper {
  private static readonly DEFAULT_DAYS: Record<string, number> = {
    annual: 21,
    sick: 14,
    maternity: 90,
    paternity: 14,
    unpaid: 30,
    bereavement: 5,
    study: 10,
    other: 5,
  };

  /**
   * Atomically debit a leave balance for an approval. The create-time check in
   * LeaveRequestsService.createRequest is a TOCTOU window — two PENDING requests
   * can both pass it then both approve, over-drawing the balance. This guards the
   * debit in the WHERE clause itself (`remaining_days >= days`): a read-then-check
   * would re-open the same race. If no row matches (insufficient balance), the
   * conditional updateMany returns count===0 and we throw, rolling back the
   * caller's enclosing $transaction (including the status flip) so the approval
   * fails cleanly instead of over-drawing.
   */
  async debitForApproval(
    tx: Prisma.TransactionClient,
    staffId: string,
    leaveType: string,
    days: number,
    tenantId: string,
    year: number = new Date().getFullYear(),
  ) {
    const debited = await tx.staff_leave_balances.updateMany({
      where: {
        tenant_id: tenantId,
        staff_id: staffId,
        leave_type: leaveType,
        year,
        remaining_days: { gte: days },
      },
      data: {
        used_days: { increment: days },
        remaining_days: { decrement: days },
      },
    });

    if (debited.count === 0) {
      throw new BadRequestException(
        'Insufficient leave balance to approve this request',
      );
    }
  }

  async adjust(
    tx: Prisma.TransactionClient,
    staffId: string,
    leaveType: string,
    days: number,
    tenantId: string,
    sign: 1 | -1,
    year: number = new Date().getFullYear(),
  ) {
    const base = LeaveBalanceTxHelper.DEFAULT_DAYS[leaveType] || 0;
    const debit = sign === -1 ? days : 0;

    await tx.staff_leave_balances.upsert({
      where: {
        tenant_id_staff_id_leave_type_year: {
          tenant_id: tenantId,
          staff_id: staffId,
          leave_type: leaveType,
          year,
        },
      },
      create: {
        staff_id: staffId,
        leave_type: leaveType,
        tenant_id: tenantId,
        year,
        total_days: base,
        used_days: debit,
        remaining_days: base - debit,
      },
      // sign=-1 (approve) debits: used +days / remaining -days.
      // sign=+1 (cancel of approved) refunds: used -days / remaining +days.
      update:
        sign === -1
          ? {
              used_days: { increment: days },
              remaining_days: { decrement: days },
            }
          : {
              used_days: { decrement: days },
              remaining_days: { increment: days },
            },
    });
  }
}
