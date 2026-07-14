import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LeaveStatus } from './dto/create-leave-request.dto';
import { LeaveBalanceTxHelper } from './leave-balance-tx.helper';

/**
 * Cancel a leave request race-safely inside the caller's transaction.
 *
 * The refund is keyed on the ACTUAL prior status via a compare-and-set FROM
 * APPROVED — never a pre-read snapshot. A concurrent approve() (PENDING→APPROVED
 * + debitForApproval) can commit under READ COMMITTED between a pre-read and the
 * cancel write; the old code decided the refund from the stale snapshot, so it
 * cancelled the now-approved request WITHOUT refunding the debited days — the
 * staff member silently lost that leave allocation.
 *
 * Order: try APPROVED→CANCELLED first (count>0 ⇒ it WAS approved ⇒ refund the
 * balance); otherwise cancel any other non-terminal status without a refund; if
 * neither matched, it is already cancelled. Only the winner of two concurrent
 * cancels transitions+refunds, so there is no double-refund either.
 */
export async function cancelLeaveRequestTx(
  tx: Prisma.TransactionClient,
  balanceTx: LeaveBalanceTxHelper,
  ids: { id: string; tenantId: string; staffId: string },
): Promise<void> {
  const { id, tenantId, staffId } = ids;
  const request = await tx.staff_leave_requests.findFirst({
    where: { id, tenant_id: tenantId, staff_id: staffId },
  });
  if (!request) throw new NotFoundException('Leave request not found');

  const where = { id, tenant_id: tenantId, staff_id: staffId };
  const data = { status: LeaveStatus.CANCELLED, updated_at: new Date() };

  const refunded = await tx.staff_leave_requests.updateMany({
    where: { ...where, status: LeaveStatus.APPROVED },
    data,
  });
  if (refunded.count > 0) {
    await balanceTx.adjust(
      tx,
      request.staff_id,
      request.leave_type,
      request.total_days,
      tenantId,
      1,
      new Date(request.start_date).getUTCFullYear(),
    );
    return;
  }

  const cancelled = await tx.staff_leave_requests.updateMany({
    where: {
      ...where,
      status: { notIn: [LeaveStatus.CANCELLED, LeaveStatus.APPROVED] },
    },
    data,
  });
  if (cancelled.count === 0) {
    throw new BadRequestException('Request is already cancelled');
  }
}
