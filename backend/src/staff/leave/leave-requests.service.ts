import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { LeaveRequestQueryDto } from './dto/leave-request-query.dto';
import {
  LeaveBalanceTxHelper,
  type LeaveDeps,
} from './leave-balance-tx.helper';
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';
import {
  cancelLeaveRequest,
  decideLeaveRequest,
  type DecideRequest,
} from './leave-cancel.helper';
import { createLeaveRequest } from './leave-request-create.helper';
import {
  findAllLeaveRequests,
  findLeaveRequestsByStaff,
  readLeaveEvidence,
  type LeaveReader,
} from './leave-requests-query.helper';

/** Leave requests: thin orchestration over the transactional helpers. */
@Injectable()
export class LeaveRequestsService {
  private readonly deps: LeaveDeps;

  constructor(
    private prisma: PrismaService,
    balanceTx: LeaveBalanceTxHelper,
    private selfStaff: LeaveSelfStaffHelper,
  ) {
    this.deps = { prisma, ledger: balanceTx, selfStaff };
  }

  private async readerOf(
    userId: string,
    tenantId: string,
  ): Promise<LeaveReader> {
    return {
      userId,
      ownStaffId: await this.selfStaff.findSelfStaffId(userId, tenantId),
    };
  }

  createRequest(createDto: CreateLeaveRequestDto, callerUserId: string) {
    return createLeaveRequest(this.deps, createDto, callerUserId);
  }

  async findAll(
    tenantId: string,
    query: LeaveRequestQueryDto,
    actorUserId: string,
  ) {
    return findAllLeaveRequests(
      this.prisma,
      tenantId,
      query,
      await this.readerOf(actorUserId, tenantId),
      await this.selfStaff.managedScope(tenantId, actorUserId),
    );
  }

  async findByStaff(
    staffId: string,
    tenantId: string,
    query: LeaveRequestQueryDto,
    actorUserId: string,
  ) {
    const reader = await this.readerOf(actorUserId, tenantId);
    return findLeaveRequestsByStaff(
      this.prisma,
      staffId,
      tenantId,
      query,
      reader,
    );
  }

  decide(
    id: string,
    tenantId: string,
    deciderUserId: string,
    dto: DecideRequest,
  ) {
    return decideLeaveRequest(this.deps, id, tenantId, deciderUserId, dto);
  }

  approve(id: string, tenantId: string, approverId: string) {
    return this.decide(id, tenantId, approverId, { decision: 'APPROVED' });
  }

  reject(id: string, tenantId: string, approverId: string, reason: string) {
    return this.decide(id, tenantId, approverId, {
      decision: 'REJECTED',
      reason,
    });
  }

  cancel(id: string, tenantId: string, actorUserId: string, intentId?: string) {
    return cancelLeaveRequest(this.deps, id, tenantId, actorUserId, intentId);
  }

  async readEvidence(id: string, tenantId: string, actorUserId: string) {
    return readLeaveEvidence(
      this.prisma,
      tenantId,
      id,
      await this.readerOf(actorUserId, tenantId),
    );
  }
}
