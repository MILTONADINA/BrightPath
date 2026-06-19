import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateLeaveRequestDto,
  LeaveStatus,
} from './dto/create-leave-request.dto';
import { LeaveBalanceService } from './leave-balance.service';
import { LeaveBalanceTxHelper } from './leave-balance-tx.helper';
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';
// prettier-ignore
import { buildLeaveRequestCreateData, deriveLeaveDays } from './leave-request-create.helper';
import {
  findAllLeaveRequests,
  findLeaveRequestsByStaff,
  findOpenLeaveRequest,
} from './leave-requests-query.helper';

@Injectable()
export class LeaveRequestsService {
  constructor(
    private prisma: PrismaService,
    private balanceService: LeaveBalanceService,
    private balanceTx: LeaveBalanceTxHelper,
    private selfStaff: LeaveSelfStaffHelper,
  ) {}

  async createRequest(createDto: CreateLeaveRequestDto, callerUserId: string) {
    // R6-22: validate the target staff belongs to the caller (self) in-tenant
    // before materialising a balance row or creating a request for them.
    await this.selfStaff.assertSelf(
      createDto.staff_id,
      createDto.tenant_id,
      callerUserId,
    );

    // R92: untrusted client total_days is decoupled from start→end (could send
    // 1 for a 30-day span to dodge the balance check); reject an inverted window
    // and DERIVE it server-side for the balance check AND the persisted row.
    createDto.total_days = deriveLeaveDays(createDto.start_date, createDto.end_date); // prettier-ignore

    const balance = await this.balanceService.getOrCreateBalance(
      createDto.staff_id,
      createDto.leave_type,
      createDto.tenant_id,
    );

    const remainingDays = balance.remaining_days ?? 0;
    if (remainingDays < createDto.total_days) {
      throw new BadRequestException(
        `Insufficient leave balance. Remaining: ${remainingDays} days`,
      );
    }

    // R71-05: idempotency — return any existing open request on double-submit.
    const existing = await findOpenLeaveRequest(this.prisma, createDto);
    if (existing) return existing;

    // R35-02: explicit allowlisted column map (attachment_url→
    // supporting_document_url); a raw DTO spread threw Prisma 500.
    return this.prisma.staff_leave_requests.create({
      data: buildLeaveRequestCreateData(createDto),
    });
  }

  findAll(tenantId: string, status?: LeaveStatus) {
    return findAllLeaveRequests(this.prisma, tenantId, status);
  }

  findAllRequests(tenantId: string, status?: LeaveStatus) {
    return this.findAll(tenantId, status);
  }

  findByStaff(staffId: string, tenantId: string) {
    return findLeaveRequestsByStaff(this.prisma, staffId, tenantId);
  }

  async approve(id: string, tenantId: string, approverId: string) {
    // R6-06: the status guard, balance debit and status flip must be ONE atomic
    // unit. A conditional updateMany keyed on `status: pending` compare-and-sets
    // the row; only the winner (count===1) debits the balance, so two concurrent
    // approve() calls can never double-debit and a debit can never be orphaned
    // from its status transition.
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.staff_leave_requests.findFirst({
        where: { id, tenant_id: tenantId },
      });

      if (!request) throw new NotFoundException('Leave request not found');

      const transitioned = await tx.staff_leave_requests.updateMany({
        where: { id, tenant_id: tenantId, status: LeaveStatus.PENDING },
        data: {
          status: LeaveStatus.APPROVED,
          approved_by: approverId,
          approved_at: new Date(),
          updated_at: new Date(),
        },
      });

      if (transitioned.count === 0) {
        throw new BadRequestException('Only pending requests can be approved');
      }

      // R-LOW: enforce the balance ATOMICALLY at approve time. The create-time
      // check is a TOCTOU window (two PENDING requests can both pass it). This
      // guarded conditional debit throws if `remaining_days < total_days`,
      // rolling back the status flip above so we never over-draw.
      await this.balanceTx.debitForApproval(
        tx,
        request.staff_id,
        request.leave_type,
        request.total_days,
        tenantId,
      );

      return tx.staff_leave_requests.findFirst({
        where: { id, tenant_id: tenantId },
      });
    });
  }

  async reject(
    id: string,
    tenantId: string,
    approverId: string,
    reason: string,
  ) {
    // Sweep (same anti-pattern as approve): compare-and-set the status flip so a
    // request that another approver transitioned between read and write cannot
    // be rejected after the fact. No balance is touched on reject.
    const request = await this.prisma.staff_leave_requests.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!request) throw new NotFoundException('Leave request not found');

    const transitioned = await this.prisma.staff_leave_requests.updateMany({
      where: { id, tenant_id: tenantId, status: LeaveStatus.PENDING },
      data: {
        status: LeaveStatus.REJECTED,
        approved_by: approverId,
        rejection_reason: reason,
        updated_at: new Date(),
      },
    });
    if (transitioned.count === 0) {
      throw new BadRequestException('Only pending requests can be rejected');
    }

    return this.prisma.staff_leave_requests.findFirst({
      where: { id, tenant_id: tenantId },
    });
  }

  async cancel(id: string, tenantId: string, staffId: string) {
    // R6-06: refund + status flip must be atomic with a compare-and-set. The
    // conditional updateMany excludes already-cancelled rows; only the winner
    // (count===1) of two concurrent cancels refunds, and the refund only fires
    // when the prior status was APPROVED — preventing a double-refund race.
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.staff_leave_requests.findFirst({
        where: { id, tenant_id: tenantId, staff_id: staffId },
      });

      if (!request) throw new NotFoundException('Leave request not found');

      const transitioned = await tx.staff_leave_requests.updateMany({
        where: {
          id,
          tenant_id: tenantId,
          staff_id: staffId,
          status: { not: LeaveStatus.CANCELLED },
        },
        data: { status: LeaveStatus.CANCELLED, updated_at: new Date() },
      });

      if (transitioned.count === 0) {
        throw new BadRequestException('Request is already cancelled');
      }

      if (String(request.status) === String(LeaveStatus.APPROVED)) {
        await this.balanceTx.adjust(
          tx,
          request.staff_id,
          request.leave_type,
          request.total_days,
          tenantId,
          1,
        );
      }

      return tx.staff_leave_requests.findFirst({
        where: { id, tenant_id: tenantId },
      });
    });
  }
}
