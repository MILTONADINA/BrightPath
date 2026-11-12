import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { leaveEntitlementSourceMissing } from './leave-entitlement-source.helper';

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

  /**
   * FR-011: adjust ONLY an existing balance row. A balance is created solely
   * from an employer/jurisdiction/contract entitlement source
   * (leave-entitlement-source.helper.ts); this helper never upserts a row from
   * a compiled default. A missing row denies with
   * LEAVE.ENTITLEMENT.SOURCE_MISSING and rolls back the caller's transaction.
   */
  async adjust(
    tx: Prisma.TransactionClient,
    staffId: string,
    leaveType: string,
    days: number,
    tenantId: string,
    sign: 1 | -1,
    year: number = new Date().getFullYear(),
  ) {
    const adjusted = await tx.staff_leave_balances.updateMany({
      where: {
        tenant_id: tenantId,
        staff_id: staffId,
        leave_type: leaveType,
        year,
      },
      // sign=-1 (approve) debits: used +days / remaining -days.
      // sign=+1 (cancel of approved) refunds: used -days / remaining +days.
      data:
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
    if (adjusted.count === 0) throw leaveEntitlementSourceMissing();
  }
}
